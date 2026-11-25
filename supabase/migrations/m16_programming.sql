-- CodeBro · Programming curriculum + safe static exercise checks.
-- Paste this whole file into the Supabase SQL Editor and run it once.
-- It is idempotent, and it only upserts programming content — existing safety
-- lessons, exercises, badges and admin edits are left untouched.

begin;

-- ===========================================================================
-- 1. Exercise schema: safe kind + static answer key
-- ===========================================================================
alter table public.exercises add column if not exists kind text not null default 'code';
alter table public.exercises add column if not exists solution text not null default '';

do $$
begin
  alter table public.exercises add constraint exercises_kind_check
    check (kind in ('code', 'fill-in-the-blank', 'fix-the-bug', 'arrange-code'));
exception when duplicate_object then null;
end $$;

-- ===========================================================================
-- 2. submit_exercise: kind-aware, hint-aware, never executes submitted code
-- ===========================================================================
-- Drop the old 3-argument overload. Leaving it in place makes a short RPC call
-- ambiguous with the new signature (both have optional trailing arguments).
drop function if exists public.submit_exercise(text, text, date);

create or replace function public.submit_exercise(
  p_exercise_id text,
  p_code text,
  p_today date default current_date,
  p_hints_used integer default 0
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_exercise exercises%rowtype;
  v_min integer;
  v_already boolean;
  v_streak integer;
  v_award jsonb;
  v_answer text;
  v_solution text;
  v_fix_bugs integer;
  v_hint_free_bonus integer := 20;
  v_total_xp integer;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_exercise from exercises where id = p_exercise_id;
  if not found then
    raise exception 'Exercise not found';
  end if;

  v_min := coalesce((v_exercise.validator ->> 'minLength')::integer, 0);
  if length(btrim(coalesce(p_code, ''))) < v_min then
    return public.zero_award() || jsonb_build_object(
      'passed', false,
      'message', 'Your solution is too short. Keep the starter code and fill in the missing part.'
    );
  end if;

  if exists (
    select 1 from jsonb_array_elements_text(coalesce(v_exercise.validator -> 'forbidden', '[]'::jsonb)) as pattern
    where strpos(coalesce(p_code, ''), pattern) > 0
  ) then
    return public.zero_award() || jsonb_build_object(
      'passed', false,
      'message', 'That approach is not allowed here. Re-read the prompt and keep the solution simple.'
    );
  end if;

  if exists (
    select 1 from jsonb_array_elements_text(coalesce(v_exercise.validator -> 'required', '[]'::jsonb)) as pattern
    where strpos(coalesce(p_code, ''), pattern) = 0
  ) then
    return public.zero_award() || jsonb_build_object(
      'passed', false,
      'message', 'Your solution is missing a key part. Check the function name and the condition.'
    );
  end if;

  -- Fill-in-the-blank and arrange-code are graded by normalized text only.
  -- Nothing here parses, compiles or evaluates the submitted answer.
  if v_exercise.kind in ('fill-in-the-blank', 'arrange-code') then
    v_answer := regexp_replace(
      lower(btrim(replace(coalesce(p_code, ''), E'\r\n', E'\n'))), '[[:space:]]+', ' ', 'g'
    );
    v_solution := regexp_replace(
      lower(btrim(replace(coalesce(v_exercise.solution, ''), E'\r\n', E'\n'))), '[[:space:]]+', ' ', 'g'
    );
    if coalesce(v_exercise.solution, '') = '' or v_answer is distinct from v_solution then
      return public.zero_award() || jsonb_build_object(
        'passed', false,
        'message', case
          when v_exercise.kind = 'arrange-code'
            then 'Not quite yet. Check the order of your lines and try again.'
          else 'Not quite yet. Check the missing word and try again.'
        end
      );
    end if;
  end if;

  select exists (
    select 1 from exercise_submissions
    where user_id = v_user and exercise_id = p_exercise_id and passed
  ) into v_already;

  insert into exercise_submissions (user_id, exercise_id, passed, code)
  values (v_user, p_exercise_id, true, coalesce(p_code, ''))
  on conflict (user_id, exercise_id) do update
    set passed = true, code = excluded.code, submitted_at = now();

  if v_already then
    v_award := public.zero_award();
  else
    v_streak := touch_streak(v_user, p_today);
    v_total_xp := v_exercise.xp_reward + case
      when greatest(coalesce(p_hints_used, 0), 0) = 0 then v_hint_free_bonus
      else 0
    end;
    v_award := award_xp(v_user, v_total_xp, 'exercise', p_exercise_id);

    if v_streak >= 7 then
      perform grant_badge(v_user, 'badge-streak-7');
    end if;
    if v_exercise.id like 'ex-prog-%' then
      perform grant_badge(v_user, 'badge-code-starter');
    end if;

    select count(*) into v_fix_bugs
    from exercise_submissions s
    join exercises e on e.id = s.exercise_id
    where s.user_id = v_user and s.passed and e.kind = 'fix-the-bug';
    if v_fix_bugs >= 5 then
      perform grant_badge(v_user, 'badge-bug-squasher');
    end if;
  end if;

  return v_award || jsonb_build_object(
    'passed', true,
    'message', coalesce(v_exercise.validator ->> 'successMessage', 'Nice work.'),
    'output', 'Checks passed · no code was executed'
  );
end;
$$;

grant execute on function public.submit_exercise(text, text, date, integer) to authenticated;

-- ===========================================================================
-- 3. Admin exercise writes preserve kind/solution when the form omits them
-- ===========================================================================
drop function if exists public.admin_save_exercise(
  text, text, text, text, text, text, text, jsonb, integer, boolean
);

create or replace function public.admin_save_exercise(
  p_id text,
  p_module_id text,
  p_slug text,
  p_title text,
  p_language text,
  p_prompt text,
  p_starter_code text,
  p_hints jsonb,
  p_xp_reward integer,
  p_published boolean,
  -- NULL means "keep the existing value" on update, or "use the default" on insert.
  p_kind text default null,
  p_solution text default null
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_before jsonb;
  v_after jsonb;
  v_existed boolean;
  v_action text;
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = 'insufficient_privilege';
  end if;

  if p_id is null or btrim(p_id) = '' then
    raise exception 'Exercise id is required';
  end if;
  if p_module_id is null or not exists (select 1 from public.modules m where m.id = p_module_id) then
    raise exception 'Exercise module not found';
  end if;
  if p_slug is null or btrim(p_slug) = '' then
    raise exception 'Slug is required';
  end if;
  if p_title is null or btrim(p_title) = '' then
    raise exception 'Title is required';
  end if;
  if p_language is null or p_language not in ('javascript', 'typescript', 'tsx', 'json', 'sql', 'bash', 'python', 'java', 'css', 'html', 'text') then
    raise exception 'Unknown exercise language: %', p_language;
  end if;
  if p_kind is not null and p_kind not in ('code', 'fill-in-the-blank', 'fix-the-bug', 'arrange-code') then
    raise exception 'Unknown exercise kind: %', p_kind;
  end if;
  if p_prompt is null or btrim(p_prompt) = '' then
    raise exception 'Exercise prompt is required';
  end if;
  if p_hints is not null and jsonb_typeof(p_hints) <> 'array' then
    raise exception 'Exercise hints must be an array';
  end if;
  if p_xp_reward is null or p_xp_reward < 0 then
    raise exception 'XP reward cannot be negative';
  end if;

  select exists (select 1 from public.exercises e where e.id = p_id) into v_existed;
  if v_existed then
    select to_jsonb(e) into v_before from public.exercises e where e.id = p_id;
  end if;

  if v_existed then
    update public.exercises
       set module_id = p_module_id,
           slug = p_slug,
           title = p_title,
           language = p_language,
           kind = coalesce(p_kind, v_before ->> 'kind', 'code'),
           prompt = p_prompt,
           starter_code = coalesce(p_starter_code, ''),
           solution = coalesce(p_solution, v_before ->> 'solution', ''),
           hints = coalesce(p_hints, '[]'::jsonb),
           xp_reward = p_xp_reward,
           is_published = p_published
     where id = p_id;
  else
    insert into public.exercises
      (id, module_id, slug, title, language, kind, prompt, starter_code, solution, hints, xp_reward, is_published)
    values
      (p_id, p_module_id, p_slug, p_title, p_language, coalesce(p_kind, 'code'),
       p_prompt, coalesce(p_starter_code, ''), coalesce(p_solution, ''),
       coalesce(p_hints, '[]'::jsonb), p_xp_reward, p_published);
  end if;

  select to_jsonb(e) into v_after from public.exercises e where e.id = p_id;
  v_action := case when v_existed then 'content_updated' else 'content_created' end;
  perform public.admin_audit(auth.uid(), v_action, 'exercise', p_id, v_before, v_after);
  return v_after;
end;
$$;

grant execute on function public.admin_save_exercise(
  text, text, text, text, text, text, text, jsonb, integer, boolean, text, text
) to authenticated;

-- ===========================================================================
-- 4. Programming content (upserted by id; no other content is touched)
-- ===========================================================================
insert into public.paths (id, slug, title, description, difficulty, icon, order_index) values
  ('path-programming', 'programming-basics', 'Programming basics', 'Start with Java, Python, CSS and HTML using safe, pattern-checked practice.', 'beginner', 'code-xml', 3)
on conflict (id) do update set slug = excluded.slug, title = excluded.title, description = excluded.description, difficulty = excluded.difficulty, icon = excluded.icon, order_index = excluded.order_index;

insert into public.modules (id, path_id, slug, title, description, icon, order_index, xp_reward) values
  ('mod-prog-java', 'path-programming', 'java-basics', 'Java basics', 'Variables, conditions and your first small Java program.', 'code', 1, 40),
  ('mod-prog-python', 'path-programming', 'python-basics', 'Python basics', 'Readable syntax, loops and functions you can reason about.', 'terminal', 2, 40),
  ('mod-prog-css', 'path-programming', 'css-basics', 'CSS basics', 'Selectors, declarations and the order that makes styles work.', 'palette', 3, 40),
  ('mod-prog-html', 'path-programming', 'html-basics', 'HTML basics', 'Tags, attributes and the shape of a simple web page.', 'file-code', 4, 40)
on conflict (id) do update set path_id = excluded.path_id, slug = excluded.slug, title = excluded.title, description = excluded.description, icon = excluded.icon, order_index = excluded.order_index, xp_reward = excluded.xp_reward;

insert into public.lessons (id, module_id, slug, title, summary, content, order_index, estimated_minutes, xp_reward) values
  ('les-prog-java', 'mod-prog-java', 'java-basics-tutorial', 'Java in one lesson', 'Classes, variables and conditions in plain Java.', '[{"type":"paragraph","text":"Java keeps code inside classes. A variable needs a type, a name and a value; the main method is where a small program starts."},{"type":"code","language":"java","code":"public class Main {\n  public static void main(String[] args) {\n    int age = 12;\n    if (age >= 18) {\n      System.out.println(\"Adult\");\n    }\n  }\n}","caption":"int stores whole numbers; System.out.println displays a line."},{"type":"list","items":["Use int for whole numbers and String for text","A condition inside if (...) must be true to run its block","Compare text with .equals(...), not =="]},{"type":"callout","tone":"info","title":"Safe by design","text":"In this app Java answers are compared as text. Nothing you type is compiled or run."}]', 1, 6, 40),
  ('les-prog-python', 'mod-prog-python', 'python-basics-tutorial', 'Python in one lesson', 'Indentation, loops and functions without the noise.', '[{"type":"paragraph","text":"Python reads close to plain English. It uses indentation, not braces, to show which lines belong together."},{"type":"code","language":"python","code":"names = [\"Ada\", \"Lin\"]\nfor name in names:\n    print(\"Hello\", name)\n\ndef greet(name):\n    return \"Hello \" + name","caption":"The indented lines are the body of the loop or function."},{"type":"list","ordered":true,"items":["Assign a value with a single equals sign: age = 12","Repeat with for item in collection:","Return a value from a function with return"]},{"type":"callout","tone":"warning","title":"Watch the colon","text":"A colon ends a for, if or def line. The next indented line is the block that repeats or runs."}]', 1, 6, 40),
  ('les-prog-css', 'mod-prog-css', 'css-basics-tutorial', 'CSS in one lesson', 'Selectors, declarations and why order matters.', '[{"type":"paragraph","text":"CSS styles HTML. A selector chooses an element, and declarations inside braces set properties such as colour and spacing."},{"type":"code","language":"css","code":".card {\n  background-color: navy;\n  color: white;\n  padding: 12px;\n}","caption":"Selector, opening brace, declarations, closing brace — in that order."},{"type":"list","items":["A class selector starts with a dot: .card","Each declaration ends with a semicolon","Values such as 16px need a unit for font-size"]},{"type":"callout","tone":"success","title":"Small fixes matter","text":"A misspelled property or a missing semicolon is ignored by the browser. Read declarations one line at a time."}]', 1, 6, 40),
  ('les-prog-html', 'mod-prog-html', 'html-basics-tutorial', 'HTML in one lesson', 'Tags, attributes and the skeleton of a page.', '[{"type":"paragraph","text":"HTML gives a page its structure. Tags wrap content, and attributes add details such as where a link points."},{"type":"code","language":"html","code":"<html>\n  <head><title>My page</title></head>\n  <body>\n    <h1>Hello</h1>\n    <a href=\"https://example.com\">Example</a>\n  </body>\n</html>","caption":"Open a tag, add content or attributes, then close it."},{"type":"list","items":["Headings run from <h1> down to <h6>","Links use href; images use src and alt","The <body> tag holds what visitors see"]},{"type":"callout","tone":"info","title":"Structure first","text":"Good HTML describes the content. CSS and JavaScript can change how it looks and behaves later."}]', 1, 6, 40)
on conflict (id) do update set module_id = excluded.module_id, slug = excluded.slug, title = excluded.title, summary = excluded.summary, content = excluded.content, order_index = excluded.order_index, estimated_minutes = excluded.estimated_minutes, xp_reward = excluded.xp_reward;

insert into public.exercises (id, module_id, slug, title, language, kind, prompt, starter_code, solution, hints, xp_reward, validator) values
  ('ex-prog-java-fill', 'mod-prog-java', 'java-variable-type', 'Declare a Java variable', 'java', 'fill-in-the-blank', 'Fill the blank with the Java type for a whole number: ____ age = 12;', 'public class Main {
  public static void main(String[] args) {
    ____ age = 12;
  }
}', 'int', '["Whole numbers use a primitive Java type.","The missing word is int."]', 60, '{"minLength":3,"successMessage":"Correct — int declares a whole number in Java."}'),
  ('ex-prog-java-fix-condition', 'mod-prog-java', 'java-fix-condition', 'Fix the Java condition', 'java', 'fix-the-bug', 'A score of exactly 50 should earn the bonus. Fix the comparison so it reads “at least 50”.', 'public class Main {
  public static void main(String[] args) {
    int score = 50;
    if (score < 50) {
      System.out.println("Bonus earned");
    }
  }
}', 'public class Main {
  public static void main(String[] args) {
    int score = 50;
    if (score >= 50) {
      System.out.println("Bonus earned");
    }
  }
}', '["“At least” includes the number itself.","Replace < with the greater-than-or-equal operator >=."]', 60, '{"required":["score >= 50"],"forbidden":["score < 50"],"minLength":40,"successMessage":"Fixed — 50 now earns the bonus."}'),
  ('ex-prog-java-arrange', 'mod-prog-java', 'java-arrange-program', 'Arrange the Java program', 'java', 'arrange-code', 'Tap these lines in the order a Java program needs. Do not type anything.', '  }
    System.out.println("Hello Java");
}
public class Main {
  public static void main(String[] args) {', 'public class Main {
  public static void main(String[] args) {
    System.out.println("Hello Java");
  }
}', '["A Java file opens with a class declaration.","The main method comes next, then its print statement, then the closing braces."]', 60, '{"minLength":1,"successMessage":"Correct order — the class wraps main, and main wraps the print."}'),
  ('ex-prog-java-fix-string', 'mod-prog-java', 'java-fix-string', 'Fix the Java string check', 'java', 'fix-the-bug', 'Fix the text comparison so the greeting is printed. Compare the value, not object identity.', 'public class Main {
  public static void main(String[] args) {
    String name = "Bro";
    if (name == "Bro") {
      System.out.println("Hello");
    }
  }
}', 'public class Main {
  public static void main(String[] args) {
    String name = "Bro";
    if (name.equals("Bro")) {
      System.out.println("Hello");
    }
  }
}', '["Java text is compared with a method.","Use name.equals(\"Bro\") inside the condition."]', 60, '{"required":["name.equals(\"Bro\")"],"forbidden":["name == \"Bro\""],"minLength":40,"successMessage":"Fixed — .equals compares the text value."}'),
  ('ex-prog-python-fill', 'mod-prog-python', 'python-loop-count', 'Complete the Python loop', 'python', 'fill-in-the-blank', 'Fill the blank so the loop runs three times: for i in range(____):', 'for i in range(____):
    print(i)', '3', '["range(n) counts from 0 up to but not including n.","Use the number 3."]', 60, '{"minLength":1,"successMessage":"Correct — range(3) prints three numbers."}'),
  ('ex-prog-python-fix-condition', 'mod-prog-python', 'python-fix-condition', 'Fix the Python condition', 'python', 'fix-the-bug', 'A score of 18 or more should pass. Fix the condition without changing the assignment.', 'score = 18
if score = 18:
    print("Pass")', 'score = 18
if score >= 18:
    print("Pass")', '["A single equals sign assigns; a condition needs a comparison.","Use the greater-than-or-equal operator >=."]', 60, '{"required":["score >= 18"],"forbidden":["if score = 18:"],"minLength":15,"successMessage":"Fixed — the condition now allows any score of 18 or more."}'),
  ('ex-prog-python-arrange', 'mod-prog-python', 'python-arrange-loop', 'Arrange the Python loop', 'python', 'arrange-code', 'Tap these lines into a working Python program. Keep the indentation.', 'for name in names:
names = ["Ada", "Lin"]
    print(name)', 'names = ["Ada", "Lin"]
for name in names:
    print(name)', '["Create the list before you loop over it.","The indented print line belongs inside the for loop."]', 60, '{"minLength":1,"successMessage":"Correct order — define the list, loop, then print each name."}'),
  ('ex-prog-python-fix-indent', 'mod-prog-python', 'python-fix-indent', 'Fix the Python indentation', 'python', 'fix-the-bug', 'The return line must belong to greet(). Indent it with four spaces.', 'def greet(name):
return "Hello " + name

print(greet("Bro"))', 'def greet(name):
    return "Hello " + name

print(greet("Bro"))', '["Python uses indentation instead of braces.","Put four spaces before return."]', 60, '{"required":["    return \"Hello \" + name"],"minLength":25,"successMessage":"Fixed — the return is now inside the function."}'),
  ('ex-prog-css-fill', 'mod-prog-css', 'css-fill-color', 'Fill the CSS colour', 'css', 'fill-in-the-blank', 'Fill the blank with a CSS colour keyword: h1 { color: ____; }', 'h1 {
  color: ____;
}', 'blue', '["CSS accepts named colours such as red, green and blue.","The missing word is blue."]', 60, '{"minLength":3,"successMessage":"Correct — blue is a valid CSS colour keyword."}'),
  ('ex-prog-css-fix-property', 'mod-prog-css', 'css-fix-property', 'Fix the CSS property', 'css', 'fix-the-bug', 'The background colour is misspelled, so the browser ignores it. Fix the property name.', '.box {
  backgroud-color: red;
  padding: 8px;
}', '.box {
  background-color: red;
  padding: 8px;
}', '["The property name has two words: background and colour.","Spell it background-color."]', 60, '{"required":["background-color: red;"],"forbidden":["backgroud-color"],"minLength":15,"successMessage":"Fixed — the browser will now paint the background red."}'),
  ('ex-prog-css-arrange', 'mod-prog-css', 'css-arrange-rule', 'Arrange the CSS rule', 'css', 'arrange-code', 'Tap these lines into a valid CSS rule.', '  color: white;
}
.card {
  padding: 12px;
  background-color: navy;', '.card {
  background-color: navy;
  color: white;
  padding: 12px;
}', '["A CSS rule starts with a selector and an opening brace.","Declarations go inside the braces, and the closing brace comes last."]', 60, '{"minLength":1,"successMessage":"Correct order — selector, declarations, then closing brace."}'),
  ('ex-prog-css-fix-size', 'mod-prog-css', 'css-fix-font-size', 'Fix the CSS font size', 'css', 'fix-the-bug', 'font-size needs a unit. Fix the value so paragraphs render at 16 pixels.', 'p {
  font-size: 16;
}', 'p {
  font-size: 16px;
}', '["CSS lengths such as this one use px.","Write 16px, not 16."]', 60, '{"required":["font-size: 16px;"],"forbidden":["font-size: 16;"],"minLength":10,"successMessage":"Fixed — 16px is a complete CSS length."}'),
  ('ex-prog-html-fill', 'mod-prog-html', 'html-fill-heading', 'Fill the HTML heading', 'html', 'fill-in-the-blank', 'Fill the blank with the heading level so this is the main heading: <h_>Title</h_>', '<h_>Title</h_>', '1', '["Headings run from h1 (largest) to h6 (smallest).","The main heading uses level 1."]', 60, '{"minLength":1,"successMessage":"Correct — h1 is the main heading."}'),
  ('ex-prog-html-fix-link', 'mod-prog-html', 'html-fix-link', 'Fix the HTML link', 'html', 'fix-the-bug', 'The link attribute is misspelled. Fix it so the anchor points to the URL.', '<a herf="https://example.com">Example</a>', '<a href="https://example.com">Example</a>', '["Links use an attribute named h-r-e-f.","Spell it href."]', 60, '{"required":["href=\"https://example.com\""],"forbidden":["herf="],"minLength":10,"successMessage":"Fixed — the anchor now uses href."}'),
  ('ex-prog-html-arrange', 'mod-prog-html', 'html-arrange-page', 'Arrange the HTML page', 'html', 'arrange-code', 'Tap these tags into the order a simple web page needs.', '    <p>Hello HTML</p>
</html>
<html>
  <head><title>My page</title></head>
  </body>
  <body>', '<html>
  <head><title>My page</title></head>
  <body>
    <p>Hello HTML</p>
  </body>
</html>', '["The html element wraps the head and the body.","The paragraph belongs inside body, and html closes last."]', 60, '{"minLength":1,"successMessage":"Correct order — a complete, well-shaped HTML page."}'),
  ('ex-prog-html-fix-image', 'mod-prog-html', 'html-fix-image', 'Fix the HTML image', 'html', 'fix-the-bug', 'The image source attribute is misspelled. Fix it so the picture can load.', '<img scr="cat.png" alt="Cat">', '<img src="cat.png" alt="Cat">', '["Images use a source attribute.","Spell it src."]', 60, '{"required":["src=\"cat.png\""],"forbidden":["scr="],"minLength":10,"successMessage":"Fixed — the image now uses src."}')
on conflict (id) do update set module_id = excluded.module_id, slug = excluded.slug, title = excluded.title, language = excluded.language, kind = excluded.kind, prompt = excluded.prompt, starter_code = excluded.starter_code, solution = excluded.solution, hints = excluded.hints, xp_reward = excluded.xp_reward, validator = excluded.validator;

insert into public.badges (id, slug, title, description, icon) values
  ('badge-code-starter', 'code-starter', 'Code starter', 'Solve your first programming problem.', 'code-xml'),
  ('badge-bug-squasher', 'bug-squasher', 'Bug squasher', 'Solve five fix-the-bug programming problems.', 'bug')
on conflict (id) do update set slug = excluded.slug, title = excluded.title, description = excluded.description, icon = excluded.icon;

-- Optional verification after running:
-- select
--   (select count(*) from public.paths where id = 'path-programming') as paths,
--   (select count(*) from public.modules where path_id = 'path-programming') as modules,
--   (select count(*) from public.lessons l join public.modules m on m.id = l.module_id where m.path_id = 'path-programming') as tutorials,
--   (select count(*) from public.exercises e join public.modules m on m.id = e.module_id where m.path_id = 'path-programming') as problems,
--   (select count(*) from public.badges where id in ('badge-code-starter', 'badge-bug-squasher')) as badges;
-- Expected: 1 path, 4 modules, 4 tutorials, 16 problems, 2 badges.

commit;
