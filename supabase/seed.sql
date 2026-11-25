-- CodeBro · seed content generated from src/data/seed.ts
-- Run supabase/schema.sql first, then this file.
-- Re-running is safe: rows are upserted by id.

insert into public.paths (id, slug, title, description, difficulty, icon, order_index) values
  ('path-everyday-safety', 'everyday-safety', 'Everyday safety', 'Spot scams, lock down your accounts and browse with confidence.', 'beginner', 'shield-check', 1),
  ('path-practical-defense', 'practical-defense', 'Practical defense', 'Hands-on habits for privacy, networks and suspicious files.', 'beginner', 'terminal', 2),
  ('path-programming', 'programming-basics', 'Programming basics', 'Start with Java, Python, CSS and HTML using safe, pattern-checked practice.', 'beginner', 'code-xml', 3)
on conflict (id) do update set slug = excluded.slug, title = excluded.title, description = excluded.description, difficulty = excluded.difficulty, icon = excluded.icon, order_index = excluded.order_index;

insert into public.modules (id, path_id, slug, title, description, icon, order_index, xp_reward) values
  ('mod-phishing', 'path-everyday-safety', 'phishing-defense', 'Phishing defense', 'Slow down, check the sender and look past the message.', 'mail-warning', 1, 150),
  ('mod-passwords', 'path-everyday-safety', 'strong-passwords', 'Strong passwords', 'Length, uniqueness and a second lock on every account.', 'key-round', 2, 150),
  ('mod-browsing', 'path-practical-defense', 'safe-browsing', 'Safe browsing', 'Read the address bar and avoid drive-by downloads.', 'globe-lock', 1, 150),
  ('mod-privacy', 'path-practical-defense', 'privacy-basics', 'Privacy basics', 'Share less, check permissions and use networks carefully.', 'eye-off', 2, 150),
  ('mod-prog-java', 'path-programming', 'java-basics', 'Java basics', 'Variables, conditions and your first small Java program.', 'code', 1, 40),
  ('mod-prog-python', 'path-programming', 'python-basics', 'Python basics', 'Readable syntax, loops and functions you can reason about.', 'terminal', 2, 40),
  ('mod-prog-css', 'path-programming', 'css-basics', 'CSS basics', 'Selectors, declarations and the order that makes styles work.', 'palette', 3, 40),
  ('mod-prog-html', 'path-programming', 'html-basics', 'HTML basics', 'Tags, attributes and the shape of a simple web page.', 'file-code', 4, 40)
on conflict (id) do update set path_id = excluded.path_id, slug = excluded.slug, title = excluded.title, description = excluded.description, icon = excluded.icon, order_index = excluded.order_index, xp_reward = excluded.xp_reward;

insert into public.lessons (id, module_id, slug, title, summary, content, order_index, estimated_minutes, xp_reward) values
  ('les-phish-1', 'mod-phishing', 'spot-the-red-flags', 'Spot the red flags', 'Recognise the pressure tactics that phishing depends on.', '[{"type":"paragraph","text":"Phishing is a message designed to make you act before you think. It borrows a brand you trust and adds pressure: a deadline, a locked account or a payment that “failed”."},{"type":"callout","tone":"info","title":"The one-second rule","text":"If a message makes you feel rushed, treat that feeling as a warning sign. Close it and open the service yourself."},{"type":"list","items":["Urgency or a threat of loss","A login link instead of a normal action","A sender address that almost matches the brand","An attachment you did not expect"]}]', 1, 4, 40),
  ('les-phish-2', 'mod-phishing', 'check-the-sender', 'Check the sender', 'Display names lie. Learn which part of the address to trust.', '[{"type":"paragraph","text":"The display name is free text. Anyone can call themselves “Your Bank”. The address after the @ is the part worth checking."},{"type":"code","language":"text","code":"From: Your Bank <security@yourbank.com>\nReply-To: helpdesk@yourbank-support.top\nReturn-Path: bounce@mail-relay.top","caption":"A real sender rarely routes replies to a different domain."},{"type":"callout","tone":"warning","title":"Lookalikes","text":"paypa1.com, micros0ft.com and yourbank-secure.top are not the real brands. Small character swaps are easy to miss on a phone."}]', 2, 5, 40),
  ('les-phish-3', 'mod-phishing', 'look-beyond-the-message', 'Look beyond the message', 'Verify a request without clicking anything in it.', '[{"type":"paragraph","text":"A message can be technically well made and still be a phish. Judge the request, not the design."},{"type":"list","ordered":true,"items":["Pause. What is this message asking me to do?","Check the full sender address and the link destination.","Open the service through its official app or a bookmark.","Report the message, then delete it."]},{"type":"callout","tone":"success","title":"If you already clicked","text":"Change that password from a trusted device, turn on two-factor authentication and check for sessions you do not recognise."}]', 3, 6, 50),
  ('les-pass-1', 'mod-passwords', 'why-length-wins', 'Why length wins', 'The math behind long passwords and passphrases.', '[{"type":"paragraph","text":"Length beats complexity. A long passphrase of ordinary words is easier to remember and harder to crack than a short password with symbols."},{"type":"code","language":"javascript","code":"const strong = (value) => value.length >= 12;\nconsole.log(strong(''correct-horse'')); // true\nconsole.log(strong(''P@ssw0rd''));      // false","caption":"Twelve characters is a floor, not a target."},{"type":"callout","tone":"warning","title":"Do not reuse","text":"One breached site should never unlock your email, bank or social accounts."}]', 1, 4, 40),
  ('les-pass-2', 'mod-passwords', 'passphrases-that-stick', 'Passphrases that stick', 'Make strong passwords you can actually remember.', '[{"type":"paragraph","text":"Build a passphrase from four unrelated words and add a personal pattern that only you know. Keep it long, keep it unique."},{"type":"list","items":["Use a different passphrase for every important account","Let a password manager remember the long ones","Never paste passwords into a message or a chat"]},{"type":"callout","tone":"info","title":"A manager is a safety tool","text":"The manager stores an encrypted vault. Your master passphrase is the one secret you memorise."}]', 2, 5, 40),
  ('les-pass-3', 'mod-passwords', 'managers-and-2fa', 'Managers and 2FA', 'Add a second lock and let a vault remember the rest.', '[{"type":"paragraph","text":"Two-factor authentication (2FA) asks for a second proof: an app code, a passkey or a security key. It stops most account takeovers even when a password leaks."},{"type":"list","ordered":true,"items":["Turn on 2FA for email first — it can reset everything else","Prefer passkeys or an authenticator app over SMS","Store recovery codes somewhere offline and safe"]},{"type":"callout","tone":"danger","title":"Never share a code","text":"Support staff will never ask for a one-time code. A caller who does is attacking you."}]', 3, 6, 50),
  ('les-browse-1', 'mod-browsing', 'read-the-address-bar', 'Read the address bar', 'Find the real domain before you trust the page.', '[{"type":"paragraph","text":"The address bar is the most honest part of a web page. Read the domain from right to left before you type anything."},{"type":"code","language":"text","code":"https://login.microsoft.com@evil.example/verify\nhostname: evil.example","caption":"Everything before the @ can be a disguise. The host after it is where you go."},{"type":"callout","tone":"info","title":"Find the real domain","text":"For example.com the registered domain is example.com. Anything extra to the left is a subdomain the owner controls."}]', 1, 4, 40),
  ('les-browse-2', 'mod-browsing', 'https-and-padlocks', 'HTTPS and padlocks', 'What encryption does and does not prove.', '[{"type":"paragraph","text":"HTTPS encrypts the connection so others on the network cannot read it. It does not prove the site is honest."},{"type":"list","items":["A padlock means the connection is private","A padlock does not mean the site is legitimate","Never enter a password just because the page looks polished"]},{"type":"callout","tone":"warning","title":"Mixed signals","text":"A familiar logo on an unfamiliar domain is a reason to stop, not to continue."}]', 2, 5, 40),
  ('les-browse-3', 'mod-browsing', 'downloads-and-pop-ups', 'Downloads and pop-ups', 'Avoid fake updates, cleaners and support scams.', '[{"type":"paragraph","text":"Most drive-by trouble arrives through downloads and fake update prompts. Install from official stores or the vendor’s own site."},{"type":"list","ordered":true,"items":["Close pop-ups instead of clicking them","Download updates through the device settings or the official app","Scan anything unexpected before opening it"]},{"type":"callout","tone":"danger","title":"Fake support calls","text":"A page that tells you to call a number is almost always a scam. Real security software does not work that way."}]', 3, 5, 50),
  ('les-priv-1', 'mod-privacy', 'what-you-share', 'What you share', 'Small public details can become security answers.', '[{"type":"paragraph","text":"Personal data is fuel for scams. Every detail you share publicly can be used to guess passwords or impersonate you."},{"type":"list","items":["Birth dates, pet names and schools are common security answers","Location posts reveal when your home is empty","Photos can contain addresses and faces in the background"]},{"type":"callout","tone":"info","title":"Share with purpose","text":"Before posting, ask who can see it and whether it will still be safe to share in a year."}]', 1, 4, 40),
  ('les-priv-2', 'mod-privacy', 'permissions-audit', 'Permissions audit', 'Give apps the least access they need.', '[{"type":"paragraph","text":"Apps should only get the permissions they need to do their job. A flashlight does not need your contacts."},{"type":"list","ordered":true,"items":["Open your device privacy settings","Review location, microphone, camera and contacts","Remove access from apps you no longer use"]},{"type":"callout","tone":"success","title":"Least privilege","text":"Start with “while using the app” and deny anything that does not make sense."}]', 2, 5, 40),
  ('les-priv-3', 'mod-privacy', 'public-wi-fi-habits', 'Public Wi-Fi habits', 'Stay private on networks you do not control.', '[{"type":"paragraph","text":"Public networks can be convenient and still be hostile. Treat every open hotspot as if someone is watching."},{"type":"list","items":["Avoid banking and password resets on public Wi-Fi","Turn off automatic joining for open networks","Use your mobile data or a trusted VPN for sensitive work"]},{"type":"callout","tone":"warning","title":"Captive portals","text":"A portal may ask for an email, but it should never ask for your account password."}]', 3, 5, 50),
  ('les-prog-java', 'mod-prog-java', 'java-basics-tutorial', 'Java in one lesson', 'Classes, variables and conditions in plain Java.', '[{"type":"paragraph","text":"Java keeps code inside classes. A variable needs a type, a name and a value; the main method is where a small program starts."},{"type":"code","language":"java","code":"public class Main {\n  public static void main(String[] args) {\n    int age = 12;\n    if (age >= 18) {\n      System.out.println(\"Adult\");\n    }\n  }\n}","caption":"int stores whole numbers; System.out.println displays a line."},{"type":"list","items":["Use int for whole numbers and String for text","A condition inside if (...) must be true to run its block","Compare text with .equals(...), not =="]},{"type":"callout","tone":"info","title":"Safe by design","text":"In this app Java answers are compared as text. Nothing you type is compiled or run."}]', 1, 6, 40),
  ('les-prog-python', 'mod-prog-python', 'python-basics-tutorial', 'Python in one lesson', 'Indentation, loops and functions without the noise.', '[{"type":"paragraph","text":"Python reads close to plain English. It uses indentation, not braces, to show which lines belong together."},{"type":"code","language":"python","code":"names = [\"Ada\", \"Lin\"]\nfor name in names:\n    print(\"Hello\", name)\n\ndef greet(name):\n    return \"Hello \" + name","caption":"The indented lines are the body of the loop or function."},{"type":"list","ordered":true,"items":["Assign a value with a single equals sign: age = 12","Repeat with for item in collection:","Return a value from a function with return"]},{"type":"callout","tone":"warning","title":"Watch the colon","text":"A colon ends a for, if or def line. The next indented line is the block that repeats or runs."}]', 1, 6, 40),
  ('les-prog-css', 'mod-prog-css', 'css-basics-tutorial', 'CSS in one lesson', 'Selectors, declarations and why order matters.', '[{"type":"paragraph","text":"CSS styles HTML. A selector chooses an element, and declarations inside braces set properties such as colour and spacing."},{"type":"code","language":"css","code":".card {\n  background-color: navy;\n  color: white;\n  padding: 12px;\n}","caption":"Selector, opening brace, declarations, closing brace — in that order."},{"type":"list","items":["A class selector starts with a dot: .card","Each declaration ends with a semicolon","Values such as 16px need a unit for font-size"]},{"type":"callout","tone":"success","title":"Small fixes matter","text":"A misspelled property or a missing semicolon is ignored by the browser. Read declarations one line at a time."}]', 1, 6, 40),
  ('les-prog-html', 'mod-prog-html', 'html-basics-tutorial', 'HTML in one lesson', 'Tags, attributes and the skeleton of a page.', '[{"type":"paragraph","text":"HTML gives a page its structure. Tags wrap content, and attributes add details such as where a link points."},{"type":"code","language":"html","code":"<html>\n  <head><title>My page</title></head>\n  <body>\n    <h1>Hello</h1>\n    <a href=\"https://example.com\">Example</a>\n  </body>\n</html>","caption":"Open a tag, add content or attributes, then close it."},{"type":"list","items":["Headings run from <h1> down to <h6>","Links use href; images use src and alt","The <body> tag holds what visitors see"]},{"type":"callout","tone":"info","title":"Structure first","text":"Good HTML describes the content. CSS and JavaScript can change how it looks and behaves later."}]', 1, 6, 40)
on conflict (id) do update set module_id = excluded.module_id, slug = excluded.slug, title = excluded.title, summary = excluded.summary, content = excluded.content, order_index = excluded.order_index, estimated_minutes = excluded.estimated_minutes, xp_reward = excluded.xp_reward;

insert into public.quizzes (id, module_id, path_id, slug, title, description, kind, time_limit_seconds, pass_score, xp_reward) values
  ('quiz-phishing', 'mod-phishing', null, 'phishing-check', 'Can you spot the phish?', 'Ten quick decisions about suspicious messages.', 'module', null, 70, 100),
  ('quiz-passwords', 'mod-passwords', null, 'password-check', 'Password health check', 'Test the habits behind strong, unique credentials.', 'module', null, 70, 100),
  ('quiz-everyday', null, 'path-everyday-safety', 'everyday-safety-final', 'Everyday safety final', 'A timed mix of everything in the first path.', 'path', 300, 70, 150)
on conflict (id) do update set module_id = excluded.module_id, path_id = excluded.path_id, slug = excluded.slug, title = excluded.title, description = excluded.description, kind = excluded.kind, time_limit_seconds = excluded.time_limit_seconds, pass_score = excluded.pass_score, xp_reward = excluded.xp_reward;

insert into public.quiz_questions (id, quiz_id, type, prompt, code_snippet, options, points, correct_answer, accepted_answers, explanation) values
  ('q-phish-1', 'quiz-phishing', 'multiple_choice', 'Which detail most strongly suggests an email is phishing?', null, '["A familiar company logo","An urgent deadline and a login link","A polite greeting","Your name in the body"]'::jsonb, 10, '"An urgent deadline and a login link"'::jsonb, null, 'Pressure plus a credential request is the core phishing pattern.'),
  ('q-phish-2', 'quiz-phishing', 'true_false', 'A sender''s display name proves who sent the email.', null, null, 10, 'false'::jsonb, null, 'Display names are free text. Check the address after the @ instead.'),
  ('q-phish-3', 'quiz-phishing', 'multiple_choice', 'A text says a parcel is held and asks you to pay a small fee through a link. What is the best first step?', null, '["Tap the link to see what happens","Reply STOP to opt out","Open the courier''s official app or website yourself","Forward it to friends as a warning"]'::jsonb, 10, '"Open the courier''s official app or website yourself"'::jsonb, null, 'Verify through a channel you choose, never through the message link.'),
  ('q-phish-4', 'quiz-phishing', 'fill_blank', 'Before clicking a link, hover or long-press it to inspect the ___.', null, null, 10, '"url"'::jsonb, '["url","address","link address","destination"]'::jsonb, 'The destination address reveals where the link really goes.'),
  ('q-phish-5', 'quiz-phishing', 'multiple_choice', 'Which URL is most likely a lookalike?', null, '["https://www.paypal.com","https://paypa1.com","https://www.microsoft.com","https://github.com"]'::jsonb, 10, '"https://paypa1.com"'::jsonb, null, 'The digit 1 replaces the letter l in “paypal”.'),
  ('q-phish-6', 'quiz-phishing', 'true_false', 'Legitimate companies often ask for your password by email.', null, null, 10, 'false'::jsonb, null, 'No legitimate service needs your password in an email.'),
  ('q-phish-7', 'quiz-phishing', 'code_output', 'What does this print?', 'const host = new URL(''https://login.paypa1.com/verify'').hostname;
console.log(host);', '["paypa1.com","login.paypa1.com","https://login.paypa1.com","verify"]'::jsonb, 10, '"login.paypa1.com"'::jsonb, null, 'hostname includes subdomains but not the protocol or path.'),
  ('q-phish-8', 'quiz-phishing', 'multiple_choice', 'You clicked a suspicious link and entered a password. What should you do first?', null, '["Wait to see if anything happens","Change that password and turn on two-factor authentication","Delete the email","Restart your phone"]'::jsonb, 10, '"Change that password and turn on two-factor authentication"'::jsonb, null, 'Contain the damage before cleaning up the message.'),
  ('q-phish-9', 'quiz-phishing', 'fill_blank', 'Unexpected attachments ending in .exe or .zip should be treated as ___.', null, null, 10, '"suspicious"'::jsonb, '["suspicious","dangerous","risky","unsafe"]'::jsonb, 'Unexpected executables and archives are a common malware delivery route.'),
  ('q-phish-10', 'quiz-phishing', 'true_false', 'Checking the full sender address, not just the display name, is a useful habit.', null, null, 10, 'true'::jsonb, null, 'The address is harder to fake than the display name.'),
  ('q-pass-1', 'quiz-passwords', 'multiple_choice', 'Which password is strongest?', null, '["Summer2026!","correct-horse-battery-staple","P@ssw0rd","maya1234"]'::jsonb, 10, '"correct-horse-battery-staple"'::jsonb, null, 'Length and unpredictability matter more than a single symbol.'),
  ('q-pass-2', 'quiz-passwords', 'true_false', 'Reusing one strong password across sites is safe if it is long.', null, null, 10, 'false'::jsonb, null, 'One breach would then unlock every account that shares it.'),
  ('q-pass-3', 'quiz-passwords', 'fill_blank', 'A password manager helps because it can create and remember ___ passwords.', null, null, 10, '"unique"'::jsonb, '["unique","strong","long","different"]'::jsonb, 'Uniqueness stops one breach from spreading.'),
  ('q-pass-4', 'quiz-passwords', 'multiple_choice', 'What does two-factor authentication add?', null, '["A longer password","A second proof such as a code or passkey","A backup email address","A stronger Wi-Fi signal"]'::jsonb, 10, '"A second proof such as a code or passkey"'::jsonb, null, 'A stolen password alone is no longer enough.'),
  ('q-pass-5', 'quiz-passwords', 'true_false', 'Short passwords become safe if you add a symbol at the end.', null, null, 10, 'false'::jsonb, null, 'Predictable substitutions do little against modern cracking.'),
  ('q-pass-6', 'quiz-passwords', 'multiple_choice', 'Where should recovery codes be stored?', null, '["A screenshot in your photo gallery","A password manager or a printed copy in a safe place","An email draft to yourself","A sticky note on your monitor"]'::jsonb, 10, '"A password manager or a printed copy in a safe place"'::jsonb, null, 'Keep recovery codes out of easily accessed accounts and public view.'),
  ('q-pass-7', 'quiz-passwords', 'code_output', 'What does this print?', 'const score = (value) => (value.length >= 12 ? ''strong'' : ''weak'');
console.log(score(''correct-horse''));', '["strong","weak","undefined","error"]'::jsonb, 10, '"strong"'::jsonb, null, '“correct-horse” is 13 characters, so it clears the threshold.'),
  ('q-pass-8', 'quiz-passwords', 'fill_blank', 'Text-message codes can be phished; app-based codes or ___ are stronger.', null, null, 10, '"passkeys"'::jsonb, '["passkeys","security keys","authenticator apps"]'::jsonb, 'Passkeys and hardware keys resist code-phishing attacks.'),
  ('q-pass-9', 'quiz-passwords', 'multiple_choice', 'A site emails you a one-time code you did not request. What does it mean?', null, '["Nothing at all","Someone may have your password and is trying to sign in","The site is broken","You won a prize"]'::jsonb, 10, '"Someone may have your password and is trying to sign in"'::jsonb, null, 'Change the password and review active sessions immediately.'),
  ('q-pass-10', 'quiz-passwords', 'true_false', 'It is fine to share a one-time code with support staff who call you.', null, null, 10, 'false'::jsonb, null, 'No legitimate support agent asks for a one-time code.'),
  ('q-every-1', 'quiz-everyday', 'multiple_choice', 'The padlock in the address bar means:', null, '["The site is honest","The connection is encrypted, not that the site is trustworthy","The site cannot track you","The site is government approved"]'::jsonb, 10, '"The connection is encrypted, not that the site is trustworthy"'::jsonb, null, 'Encryption protects the trip, not the destination.'),
  ('q-every-2', 'quiz-everyday', 'true_false', 'https://example.com and https://examp1e.com are the same site.', null, null, 10, 'false'::jsonb, null, 'A digit 1 in place of the letter l is a different domain.'),
  ('q-every-3', 'quiz-everyday', 'multiple_choice', 'A pop-up says your device is infected and asks you to call a number. Best action?', null, '["Call the number","Close the tab and run your device''s own security check","Download the offered cleaner","Enter your card details"]'::jsonb, 10, '"Close the tab and run your device''s own security check"'::jsonb, null, 'Fake support pages create urgency to steal money and access.'),
  ('q-every-4', 'quiz-everyday', 'fill_blank', 'Before entering personal data, check the site''s ___ in the address bar.', null, null, 10, '"domain"'::jsonb, '["domain","address","url"]'::jsonb, 'The registered domain tells you who controls the page.'),
  ('q-every-5', 'quiz-everyday', 'multiple_choice', 'Which is the safest download source?', null, '["A random advertisement","The official app store or vendor site","An unexpected email attachment","A pop-up offering a free cleaner"]'::jsonb, 10, '"The official app store or vendor site"'::jsonb, null, 'Official channels reduce the chance of bundled malware.'),
  ('q-every-6', 'quiz-everyday', 'true_false', 'Public Wi-Fi is always safe if it asks for a password.', null, null, 10, 'false'::jsonb, null, 'A shared password does not make the network trustworthy.'),
  ('q-every-7', 'quiz-everyday', 'code_output', 'What does this print?', 'console.log(new URL(''http://bank.example.com'').protocol);', '["https:","http:","bank.example.com","//"]'::jsonb, 10, '"http:"'::jsonb, null, 'The protocol is http:, so the connection is not encrypted.'),
  ('q-every-8', 'quiz-everyday', 'multiple_choice', 'A flashlight app asks for access to your contacts. What should you do?', null, '["Allow everything","Deny the permission and consider a simpler app","Share your contacts","Ignore the prompt forever"]'::jsonb, 10, '"Deny the permission and consider a simpler app"'::jsonb, null, 'A flashlight has no legitimate need for contacts.'),
  ('q-every-9', 'quiz-everyday', 'fill_blank', 'Only install apps from official ___ or trusted vendor sites.', null, null, 10, '"stores"'::jsonb, '["stores","app stores","sources","marketplaces"]'::jsonb, 'Official stores review apps and make removal easier.'),
  ('q-every-10', 'quiz-everyday', 'true_false', 'Logging out of a shared computer is an important habit.', null, null, 10, 'true'::jsonb, null, 'An open session can expose your account to the next person.')
on conflict (id) do update set quiz_id = excluded.quiz_id, type = excluded.type, prompt = excluded.prompt, code_snippet = excluded.code_snippet, options = excluded.options, points = excluded.points, correct_answer = excluded.correct_answer, accepted_answers = excluded.accepted_answers, explanation = excluded.explanation;

insert into public.challenges (id, slug, title, category, difficulty, points, prompt, payload, answer_type, options, correct_option_id, flag_hash, accepted_flag_hashes, explanation, estimated_minutes) values
  ('chal-phish-invoice', 'urgent-invoice', 'The urgent invoice', 'phishing', 'beginner', 100, 'Which domain is this message really sending you to? Enter it exactly.', '{"type":"email","from":"Billing <billing@acme-invoices.co>","subject":"FINAL NOTICE: invoice #4471","body":"Your payment failed and your account will be suspended today.\n\nReview and pay now: https://acme-invoices.co/pay/4471\n\nAccounts Team"}'::jsonb, 'identification', '[]'::jsonb, '', public.challenge_flag_hash('acme-invoices.co'), array[public.challenge_flag_hash('acme-invoices.co'), public.challenge_flag_hash('https://acme-invoices.co')]::text[], 'The domain acme-invoices.co is not your supplier. Urgency plus a payment link is the tell.', 3),
  ('chal-phish-lookalike', 'lookalike-login', 'The lookalike login', 'phishing', 'beginner', 120, 'Which hostname is the link really sending you to?', '{"type":"text","content":"A message asks you to confirm a payment:\n\nhttps://secure-paypa1.com/login?next=verify"}'::jsonb, 'multiple_choice', '[{"id":"opt-a","label":"secure-paypal.com"},{"id":"opt-b","label":"secure-paypa1.com"},{"id":"opt-c","label":"secure-paypall.com"},{"id":"opt-d","label":"paypal-secure.com"}]'::jsonb, 'opt-b', '', '{}'::text[], 'The hostname is secure-paypa1.com. The digit 1 replaces the letter l in “paypal”.', 3),
  ('chal-pass-reuse', 'one-password-everywhere', 'One password everywhere', 'passwords', 'beginner', 100, 'What habit let one breach turn into several account takeovers?', '{"type":"logs","lines":["2026-03-02 09:14 breach-notice  maya@example.com  Summer2026!","2026-03-02 09:15 credential-stuff  mail.example.com  accepted","2026-03-02 09:16 credential-stuff  shop.example.com  accepted","2026-03-02 09:17 credential-stuff  bank.example.com  blocked (2FA)"]}'::jsonb, 'multiple_choice', '[{"id":"opt-a","label":"Using the same password on several sites"},{"id":"opt-b","label":"Choosing a password with symbols"},{"id":"opt-c","label":"Writing the password down"},{"id":"opt-d","label":"Changing the password every decade"}]'::jsonb, 'opt-a', '', '{}'::text[], 'The same password was tried across sites. Unique passwords and 2FA break the chain.', 4),
  ('chal-pass-length', 'rate-the-passphrase', 'Rate the passphrase', 'passwords', 'beginner', 80, 'Which option is the strongest passphrase?', '{"type":"text","content":"A. Summer2026!\nB. P@ssw0rd\nC. correct-horse-battery-staple\nD. maya1234"}'::jsonb, 'multiple_choice', '[{"id":"opt-a","label":"Summer2026!"},{"id":"opt-b","label":"P@ssw0rd"},{"id":"opt-c","label":"correct-horse-battery-staple"},{"id":"opt-d","label":"maya1234"}]'::jsonb, 'opt-c', '', '{}'::text[], 'Four unrelated words give length and unpredictability that a short symbol swap cannot match.', 2),
  ('chal-web-url', 'decode-the-url', 'Decode the URL', 'web', 'intermediate', 100, 'Which domain will the browser actually visit? Enter the hostname.', '{"type":"code","language":"text","code":"https://login.microsoft.com@evil.example/verify"}'::jsonb, 'identification', '[]'::jsonb, '', public.challenge_flag_hash('evil.example'), '{}'::text[], 'Everything before the @ is user information. The real host is evil.example.', 4),
  ('chal-web-padlock', 'padlock-or-trap', 'Padlock or trap', 'web', 'beginner', 90, 'A page shows a padlock. Does that prove the site is legitimate?', '{"type":"text","content":"The address bar shows a closed padlock and the page looks exactly like your bank."}'::jsonb, 'true_false', '[{"id":"tf-true","label":"True"},{"id":"tf-false","label":"False"}]'::jsonb, 'tf-false', '', '{}'::text[], 'A padlock proves encryption, not honesty. Check the domain itself.', 2),
  ('chal-net-hotspot', 'free-hotspot', 'The free hotspot', 'network', 'beginner', 110, 'The airport portal asks for your email password to “activate” the Wi-Fi. What should you never enter? One word.', '{"type":"text","content":"AirportWiFi_Free\n\nTo continue, sign in with your email address and password.\n[ Email ] [ Password ] [ Connect ]"}'::jsonb, 'identification', '[]'::jsonb, '', public.challenge_flag_hash('password'), array[public.challenge_flag_hash('password'), public.challenge_flag_hash('passphrase'), public.challenge_flag_hash('credentials')]::text[], 'A captive portal may need an email, but never your account password.', 2),
  ('chal-net-dns', 'follow-the-lookup', 'Follow the lookup', 'network', 'intermediate', 130, 'Which queried domain is a lookalike? Enter it exactly.', '{"type":"logs","lines":["query  updates.microsoft.com","query  cdn.microsoft.com","query  updates.micros0ft.com","query  login.microsoft.com"]}'::jsonb, 'identification', '[]'::jsonb, '', public.challenge_flag_hash('updates.micros0ft.com'), '{}'::text[], 'micros0ft uses a zero instead of the letter o. The other queries match the real domain.', 4),
  ('chal-forensics-header', 'email-header-detective', 'Email header detective', 'forensics', 'intermediate', 140, 'Which header is most trustworthy for tracing the real sender?', '{"type":"email","from":"Security <security@yourbank.com>","subject":"Unusual sign-in","body":"From: Security <security@yourbank.com>\nReply-To: helpdesk@yourbank-support.top\nReturn-Path: bounce@mail-relay.top"}'::jsonb, 'multiple_choice', '[{"id":"opt-a","label":"Reply-To"},{"id":"opt-b","label":"From"},{"id":"opt-c","label":"Return-Path"},{"id":"opt-d","label":"Subject"}]'::jsonb, 'opt-c', '', '{}'::text[], 'Reply-To and From can be set by the sender. Return-Path reflects the envelope used for delivery.', 4),
  ('chal-social-otp', 'verification-code-call', 'The verification code call', 'social', 'beginner', 120, 'A caller says they are from IT support and asks you to read out the code you just received. Should you read it?', '{"type":"text","content":"Caller: “Hi, this is IT. We are testing your account. You should have received a six-digit code. Please read it to me.”"}'::jsonb, 'true_false', '[{"id":"tf-true","label":"True"},{"id":"tf-false","label":"False"}]'::jsonb, 'tf-false', '', '{}'::text[], 'A one-time code is the second lock on your account. No real support agent needs it.', 2)
on conflict (id) do update set slug = excluded.slug, title = excluded.title, category = excluded.category, difficulty = excluded.difficulty, points = excluded.points, prompt = excluded.prompt, payload = excluded.payload, answer_type = excluded.answer_type, options = excluded.options, correct_option_id = excluded.correct_option_id, flag_hash = excluded.flag_hash, accepted_flag_hashes = excluded.accepted_flag_hashes, explanation = excluded.explanation, estimated_minutes = excluded.estimated_minutes;

insert into public.challenge_hints (id, challenge_id, text, point_cost) values
  ('hint-invoice-1', 'chal-phish-invoice', 'Read the link from the message body, not the display name.', 10),
  ('hint-invoice-2', 'chal-phish-invoice', 'The domain is the part between https:// and the next slash.', 20),
  ('hint-lookalike-1', 'chal-phish-lookalike', 'The hostname comes right after the protocol.', 10),
  ('hint-lookalike-2', 'chal-phish-lookalike', 'Stop at the first slash after the domain.', 20),
  ('hint-reuse-1', 'chal-pass-reuse', 'Look at what the attacker reused between sites.', 10),
  ('hint-reuse-2', 'chal-pass-reuse', 'Two words: the password was not unique.', 20),
  ('hint-length-1', 'chal-pass-length', 'Count characters before you look at symbols.', 10),
  ('hint-length-2', 'chal-pass-length', 'The longest option is also the least predictable.', 20),
  ('hint-url-1', 'chal-web-url', 'The @ symbol separates credentials from the host.', 10),
  ('hint-url-2', 'chal-web-url', 'Read the part after the @, up to the next slash.', 20),
  ('hint-padlock-1', 'chal-web-padlock', 'Think about what HTTPS protects.', 10),
  ('hint-padlock-2', 'chal-web-padlock', 'Encryption does not verify the owner’s intentions.', 20),
  ('hint-hotspot-1', 'chal-net-hotspot', 'A network portal is not your email provider.', 10),
  ('hint-hotspot-2', 'chal-net-hotspot', 'The field that should stay empty is the secret one.', 20),
  ('hint-dns-1', 'chal-net-dns', 'Compare the domains character by character.', 10),
  ('hint-dns-2', 'chal-net-dns', 'One letter has been replaced by a digit.', 20),
  ('hint-header-1', 'chal-forensics-header', 'One header is added by the mail system, not the author.', 10),
  ('hint-header-2', 'chal-forensics-header', 'It starts with the word “Return”.', 20),
  ('hint-otp-1', 'chal-social-otp', 'Ask why someone else would need your second factor.', 10),
  ('hint-otp-2', 'chal-social-otp', 'The code proves it is you, not them.', 20)
on conflict (id) do update set challenge_id = excluded.challenge_id, text = excluded.text, point_cost = excluded.point_cost;

insert into public.exercises (id, module_id, slug, title, language, kind, prompt, starter_code, solution, hints, xp_reward, validator) values
  ('ex-url-safety', 'mod-browsing', 'https-only', 'Only trust encrypted URLs', 'javascript', 'code', 'Complete isSafeUrl(url) so it returns true only when the URL starts with https://. This exercise is checked by pattern, not executed.', 'function isSafeUrl(url) {
  // Return true only for https URLs
}

console.log(isSafeUrl(''https://example.com''));', 'function isSafeUrl(url) {
  return url.startsWith(''https://'');
}', '["Use the startsWith method on the string.","Return the comparison directly: return url.startsWith(\"https://\");"]', 60, '{"required":["https://","return","function isSafeUrl"],"forbidden":["http://"],"minLength":40,"successMessage":"Correct — your check accepts HTTPS and rejects plain HTTP."}'),
  ('ex-pass-length', 'mod-passwords', 'twelve-characters', 'Enforce a length floor', 'javascript', 'code', 'Complete isStrongPassword(value) so it returns true only when the password is at least 12 characters. This exercise is checked by pattern, not executed.', 'function isStrongPassword(value) {
  // Return true when value has at least 12 characters
}

console.log(isStrongPassword("correct-horse"));', 'function isStrongPassword(value) {
  return value.length >= 12;
}', '["Read the length property of the string.","Return value.length >= 12;"]', 60, '{"required":["length","12","return","function isStrongPassword"],"forbidden":["eval("],"minLength":40,"successMessage":"Correct — twelve characters is your minimum."}'),
  ('ex-sender-domain', 'mod-phishing', 'sender-domain', 'Extract the sender domain', 'javascript', 'code', 'Complete senderDomain(address) so it returns the part of the address after the @. This exercise is checked by pattern, not executed.', 'function senderDomain(address) {
  // Return the text after the @
}

console.log(senderDomain("security@yourbank.com"));', 'function senderDomain(address) {
  return address.split("@")[1];
}', '["Split the address on the @ symbol.","Return the second part after the split: index 1."]', 60, '{"required":["split","return","function senderDomain"],"forbidden":["eval("],"minLength":40,"successMessage":"Correct — the domain after the @ is the part that matters."}'),
  ('ex-redact-email', 'mod-privacy', 'redact-email', 'Redact before sharing', 'javascript', 'code', 'Complete redactEmail(value) so it replaces the personal part of the address with “hidden”, keeping the domain. This exercise is checked by pattern, not executed.', 'function redactEmail(value) {
  // Replace the local part with "hidden"
}

console.log(redactEmail("maya@example.com"));', 'function redactEmail(value) {
  return "hidden@" + value.split("@")[1];
}', '["Split the address and keep the part after the @.","Return the domain with hidden prefixed to it."]', 60, '{"required":["hidden","return","function redactEmail"],"forbidden":["eval("],"minLength":40,"successMessage":"Correct — the domain stays useful, the identity stays private."}'),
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
  ('badge-first-lesson', 'first-step', 'First step', 'Complete your first lesson.', 'footprints'),
  ('badge-phish-spotter', 'phish-spotter', 'Phish spotter', 'Pass the phishing quiz.', 'mail-check'),
  ('badge-streak-7', 'seven-day-streak', 'Seven-day streak', 'Learn seven days in a row.', 'flame'),
  ('badge-quiz-ace', 'quiz-ace', 'Quiz ace', 'Score 100% on any quiz.', 'award'),
  ('badge-module-master', 'module-master', 'Module master', 'Complete every lesson in a module.', 'layers'),
  ('badge-first-catch', 'first-catch', 'First catch', 'Solve your first challenge.', 'crosshair'),
  ('badge-code-starter', 'code-starter', 'Code starter', 'Solve your first programming problem.', 'code-xml'),
  ('badge-bug-squasher', 'bug-squasher', 'Bug squasher', 'Solve five fix-the-bug programming problems.', 'bug')
on conflict (id) do update set slug = excluded.slug, title = excluded.title, description = excluded.description, icon = excluded.icon;
