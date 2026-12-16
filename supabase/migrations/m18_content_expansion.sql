-- CodeBro M18 — content expansion
--
-- Adds four beginner modules (Social engineering, Account recovery, Mobile
-- safety, Malware defense), their lessons, quizzes, challenges, exercises and
-- badges. Content is mirrored from content/content-expansion.json through
-- src/data/seed.ts and supabase/seed.sql.
--
-- Paste this whole file into the Supabase SQL Editor. It is one transaction,
-- idempotent (upsert by id), and never updates or deletes user rows. Existing
-- lesson progress, quiz attempts, challenge solves and XP are preserved.
--
-- New modules are appended at the end of their paths, so existing module and
-- lesson order indexes do not change. The new quizzes award their badges on
-- the first pass only; the new Mobile safety module awards Device defender
-- when its final lesson completes.

begin;

-- ---------------------------------------------------------------------------
-- 1. New content rows (mirrors supabase/seed.sql)
-- ---------------------------------------------------------------------------
insert into public.modules (id, path_id, slug, title, description, icon, order_index, xp_reward) values
  ('mod-social-engineering', 'path-everyday-safety', 'social-engineering', 'Social engineering', 'Recognise pressure, impersonation and requests that rush you.', 'users', 3, 150),
  ('mod-account-recovery', 'path-everyday-safety', 'account-recovery', 'Account recovery', 'Prepare recovery options before an account lockout happens.', 'life-buoy', 4, 150),
  ('mod-mobile-safety', 'path-practical-defense', 'mobile-safety', 'Mobile safety', 'Lock down the phone that holds your accounts and messages.', 'smartphone', 3, 150),
  ('mod-malware-defense', 'path-practical-defense', 'malware-defense', 'Malware defense', 'Spot suspicious files and recover without spreading them.', 'bug-off', 4, 150)
on conflict (id) do update set path_id = excluded.path_id, slug = excluded.slug, title = excluded.title, description = excluded.description, icon = excluded.icon, order_index = excluded.order_index, xp_reward = excluded.xp_reward;

insert into public.lessons (id, module_id, slug, title, summary, content, order_index, estimated_minutes, xp_reward) values
  ('les-social-1', 'mod-social-engineering', 'why-pressure-works', 'Why pressure works', 'Name the feelings that manipulation tries to create.', '[{"type":"paragraph","text":"Social engineering is the craft of making a normal person do something unsafe without forcing them. The attacker does not need a technical flaw when a rushed decision will open the door."},{"type":"heading","text":"The pressure toolkit"},{"type":"list","items":["Urgency: “act now or the account closes”","Authority: “this is IT, legal or the police”","Fear: a fine, a lockout or a lost parcel","Helpfulness: a stranger who seems to be saving you time","Secrecy: “do not tell anyone, this is confidential”"]},{"type":"callout","tone":"info","title":"The pause is the defence","text":"A genuine urgent request can still survive a short pause. If stopping for two minutes breaks the request, the urgency was the attack."},{"type":"paragraph","text":"You do not have to be suspicious of every person. You only have to refuse to make a security decision while you feel rushed, afraid or flattered."}]'::jsonb, 1, 4, 40),
  ('les-social-2', 'mod-social-engineering', 'verify-out-of-band', 'Verify out of band', 'Check a request through a channel the sender did not choose.', '[{"type":"paragraph","text":"Out-of-band verification means checking a request through a second route that the requester does not control. A phone call to a known number beats a reply to an email."},{"type":"list","ordered":true,"items":["Stop before you click, reply or pay.","Find the organisation’s contact details yourself: an app, a statement or a saved number.","Ask a person you already know to confirm the request.","Act only after the second route agrees with the first."]},{"type":"callout","tone":"warning","title":"Never verify inside the message","text":"A link, a phone number or a reply address inside a suspicious message can belong to the attacker. Using it is not verification; it is continuing the conversation on their terms."},{"type":"callout","tone":"success","title":"Short and boring works","text":"“I will call the number on my card and check” is a complete response. You do not owe a stranger an explanation or an immediate answer."}]'::jsonb, 2, 5, 40),
  ('les-social-3', 'mod-social-engineering', 'authority-and-impersonation', 'Authority and impersonation', 'Handle requests that borrow a role you are used to trusting.', '[{"type":"paragraph","text":"Impersonation works because we are trained to cooperate with certain roles: a manager, an IT technician, a delivery driver, a bank, the police or a utility company. The role is easy to claim and hard to check in the moment."},{"type":"list","items":["IT support asking for a password or a one-time code","An executive asking for a quiet payment or gift cards","A delivery message asking for a small redelivery fee","A utility or tax caller threatening immediate disconnection"]},{"type":"callout","tone":"danger","title":"Payment changes need a second person","text":"A new bank account, a new payment link or a sudden change of process is a high-risk request even when it appears to come from a known name. Confirm it through a saved contact and a second team member."},{"type":"paragraph","text":"Report impersonation attempts to the real organisation and to the people who can warn others. Reporting is not embarrassing; it removes the attacker’s advantage of silence."}]'::jsonb, 3, 6, 50),
  ('les-recovery-1', 'mod-account-recovery', 'recovery-options', 'Recovery options', 'Know how you would get back in before you are locked out.', '[{"type":"paragraph","text":"Recovery is the path back into an account when the password is lost, a device is gone or someone else has taken over. The time to design that path is while everything still works."},{"type":"list","items":["A recovery email you still control and check","A phone number that is not your only second factor","Recovery codes stored away from the account","A passkey or security key where the service supports one"]},{"type":"callout","tone":"warning","title":"Do not reuse the same lock","text":"If the recovery email uses the same password as the account, one breach can open both. Keep recovery routes separate and protected by their own strong credentials."},{"type":"callout","tone":"info","title":"Review once a year","text":"Old phone numbers and abandoned email addresses are a common reason recovery fails. Check that every route still belongs to you."}]'::jsonb, 1, 4, 40),
  ('les-recovery-2', 'mod-account-recovery', 'recovery-codes-and-backups', 'Recovery codes and backups', 'Store one-time codes so a lost phone does not become a lost account.', '[{"type":"paragraph","text":"Recovery codes are spare keys. They let you prove the account is yours when your usual second factor is unavailable. Because they are powerful, they need the same care as a password."},{"type":"list","ordered":true,"items":["Generate the codes from the account’s security settings.","Store them in a password manager or a printed copy in a safe place.","Use each code once and mark it as used.","Generate a fresh set when codes run low or a device is lost."]},{"type":"callout","tone":"warning","title":"Not in the camera roll","text":"A screenshot of recovery codes is inside the same phone and cloud account you are trying to protect. Store the codes somewhere separate from the account they unlock."},{"type":"callout","tone":"success","title":"Test the plan","text":"Confirm that your recovery email works and that you can find your codes before an emergency. A recovery plan you cannot follow is only a guess."}]'::jsonb, 2, 5, 40),
  ('les-recovery-3', 'mod-account-recovery', 'if-an-account-is-taken-over', 'If an account is taken over', 'Contain a takeover in the right order and keep the evidence.', '[{"type":"paragraph","text":"A takeover can feel like a race, but order matters. Secure the account that can reset the others first, then remove the attacker’s access, then repair the damage."},{"type":"list","ordered":true,"items":["Use a trusted device to secure your email account first.","Change the password and turn on a stronger second factor.","Sign out unfamiliar sessions and revoke unknown app access.","Check forwarding rules, recovery addresses and payment details for changes.","Tell contacts who may receive messages from the account."]},{"type":"callout","tone":"danger","title":"Do not pay to get back in","text":"A message demanding payment to restore your account is an attack, not a support process. Use the service’s official recovery flow and ask its real support team for help."},{"type":"callout","tone":"info","title":"Keep a short record","text":"Note what changed, when you noticed it and which sessions you removed. That record helps support staff and helps you spot anything you missed."}]'::jsonb, 3, 6, 50),
  ('les-mobile-1', 'mod-mobile-safety', 'lock-screen-and-updates', 'Lock screen and updates', 'Make the phone hard to open and quick to patch.', '[{"type":"paragraph","text":"Your phone is a wallet, a mailbox and a second factor in one object. A short screen timeout and a strong passcode protect all three when the phone leaves your hand."},{"type":"list","items":["Use a long PIN or passcode, not a four-digit pattern","Set the screen to lock after a short delay","Enable biometrics only as a convenience on top of the passcode","Turn on automatic system and app updates"]},{"type":"callout","tone":"info","title":"Updates are fixes","text":"System updates often close security holes that are already known to attackers. Delaying them keeps the phone exposed for no benefit."},{"type":"callout","tone":"warning","title":"Avoid unofficial unlocks","text":"Jailbreaking or rooting a phone can remove the protections the manufacturer built in. It also makes future updates harder to apply."}]'::jsonb, 1, 4, 40),
  ('les-mobile-2', 'mod-mobile-safety', 'app-permissions-and-sideloading', 'App permissions and sideloading', 'Give apps the least access they need, and install from real stores.', '[{"type":"paragraph","text":"An app’s permissions are its keys to your data. A simple tool should not need your contacts, messages or microphone, no matter how helpful its description sounds."},{"type":"list","ordered":true,"items":["Install from the official app store or the vendor’s own site.","Read the permission list before you tap install.","Deny access that does not match the app’s job.","Review permissions later and remove access from apps you no longer use."]},{"type":"callout","tone":"danger","title":"Sideloading is a trust decision","text":"Installing an app file from a message, a forum or a random website skips store review and update checks. Only do it for software you can verify from the maker."},{"type":"callout","tone":"success","title":"Least privilege","text":"Start with “while using the app” or “ask every time”. You can always grant more later, but a permission already given is easy to forget."}]'::jsonb, 2, 5, 40),
  ('les-mobile-3', 'mod-mobile-safety', 'lost-or-stolen-phone', 'Lost or stolen phone', 'Prepare a remote lock before you ever need it.', '[{"type":"paragraph","text":"A lost phone is urgent, but it is easier to handle if the account, the device and the recovery paths were prepared in advance. The first goal is to stop other people using your sessions."},{"type":"list","ordered":true,"items":["Turn on the device’s find-and-lock feature now, while the phone is with you.","If it is lost, lock it remotely and show a contact message on the screen.","Change the password for your main email account from another trusted device.","Revoke sessions for the lost phone and check for unfamiliar sign-ins.","Report the loss to your carrier and, if needed, erase the device remotely."]},{"type":"callout","tone":"warning","title":"Do not confront a thief","text":"Never arrange to meet someone who has your phone. Use the remote tools, the carrier and the police. Your safety matters more than the device."},{"type":"callout","tone":"success","title":"Back up before loss","text":"Regular backups mean a remote erase does not also erase your photos and notes. Check that the backup runs and that you know how to restore it."}]'::jsonb, 3, 5, 50),
  ('les-malware-1', 'mod-malware-defense', 'how-malware-arrives', 'How malware arrives', 'Learn the delivery routes before you open anything.', '[{"type":"paragraph","text":"Malware is unwanted software that runs on your device. It usually arrives through something you choose to open, install or allow, which is why small habits matter more than fear."},{"type":"list","items":["Unexpected email attachments and links","Fake update or “cleaner” pop-ups","Pirated software and cracked installers","Advertisements that lead to lookalike download pages"]},{"type":"callout","tone":"warning","title":"Watch the double extension","text":"A file named invoice.pdf.exe is an executable, not a PDF. Your device may hide the real extension, so check the full name before opening."},{"type":"callout","tone":"info","title":"Documents can carry code","text":"Some document files can ask you to enable macros or run embedded content. If the document came from outside your normal workflow, do not enable it."}]'::jsonb, 1, 4, 40),
  ('les-malware-2', 'mod-malware-defense', 'warning-signs', 'Warning signs', 'Notice behaviour changes without panicking at every pop-up.', '[{"type":"paragraph","text":"Malware does not always announce itself. The useful signals are changes: the device becomes slower, the battery drains faster, new apps appear or the browser starts opening pages you did not request."},{"type":"list","items":["Pop-ups that appear even when the browser is closed","A search engine or home page you did not set","New admin tools, profiles or accessibility access you did not add","Files that rename themselves or demand payment"]},{"type":"callout","tone":"warning","title":"A warning can be the attack","text":"A page that says your device is infected and asks you to call a number or install a cleaner is a common scam. Real security tools do not sell support through a pop-up."},{"type":"callout","tone":"info","title":"Check the source","text":"Before you act on a warning, open your device’s own security settings or the official store listing. Verify the problem from a place the attacker does not control."}]'::jsonb, 2, 5, 40),
  ('les-malware-3', 'mod-malware-defense', 'clean-and-recover', 'Clean and recover', 'Contain an infection, remove it and change what it touched.', '[{"type":"paragraph","text":"If you think a device is infected, slow down and contain it. Disconnecting limits spread, and a trusted scan gives you a clearer picture before you start deleting things."},{"type":"list","ordered":true,"items":["Disconnect the device from Wi-Fi and unplug removable drives.","Run a scan with the device’s built-in or a trusted security tool.","Update the system and apps after the scan.","Remove what the scan identifies, then restart and scan again.","Change passwords for accounts used on the device, starting with email.","Restore from a backup you trust if the device cannot be cleaned."]},{"type":"callout","tone":"danger","title":"Ransomware is not a support chat","text":"A message demanding payment to unlock files is an attack. Disconnect the device, keep the evidence and use your backups. Paying does not guarantee recovery."},{"type":"callout","tone":"success","title":"Backups break the leverage","text":"A recent backup you have tested turns a disaster into an inconvenience. Keep at least one copy offline or in a separate account."}]'::jsonb, 3, 6, 50)
on conflict (id) do update set module_id = excluded.module_id, slug = excluded.slug, title = excluded.title, summary = excluded.summary, content = excluded.content, order_index = excluded.order_index, estimated_minutes = excluded.estimated_minutes, xp_reward = excluded.xp_reward;

insert into public.quizzes (id, module_id, path_id, slug, title, description, kind, time_limit_seconds, pass_score, xp_reward) values
  ('quiz-social-engineering', 'mod-social-engineering', null, 'social-engineering-check', 'Spot the manipulation', 'Eight decisions about pressure, impersonation and verification.', 'module', null, 70, 100),
  ('quiz-account-recovery', 'mod-account-recovery', null, 'account-recovery-check', 'Recovery readiness', 'Check that a lost device does not become a lost account.', 'module', null, 70, 100),
  ('quiz-mobile-safety', 'mod-mobile-safety', null, 'mobile-safety-check', 'Mobile safety check', 'Test the habits that protect a phone and its accounts.', 'module', null, 70, 100),
  ('quiz-malware-defense', 'mod-malware-defense', null, 'malware-defense-check', 'Malware defense check', 'Eight questions about suspicious files and safe recovery.', 'module', null, 70, 100)
on conflict (id) do update set module_id = excluded.module_id, path_id = excluded.path_id, slug = excluded.slug, title = excluded.title, description = excluded.description, kind = excluded.kind, time_limit_seconds = excluded.time_limit_seconds, pass_score = excluded.pass_score, xp_reward = excluded.xp_reward;

insert into public.quiz_questions (id, quiz_id, type, prompt, code_snippet, options, points, correct_answer, accepted_answers, explanation) values
  ('q-social-1', 'quiz-social-engineering', 'multiple_choice', 'A caller says your account will be closed today unless you confirm your password now. What is the strongest warning sign?', null, '["The caller knows your name","Urgency plus a request for a secret","The call arrives during work hours","The caller sounds friendly"]'::jsonb, 10, '"Urgency plus a request for a secret"'::jsonb, null, 'Pressure plus a credential request is the core social-engineering pattern.'),
  ('q-social-2', 'quiz-social-engineering', 'true_false', 'A display name or caller ID proves who is contacting you.', null, null, 10, 'false'::jsonb, null, 'Names and numbers can be spoofed. Verify through a channel you choose.'),
  ('q-social-3', 'quiz-social-engineering', 'multiple_choice', 'Someone claiming to be from IT asks you to read back a login code. What should you do?', null, '["Read the code so they can fix the account","Refuse, then verify the request through your organisation’s known contact route","Send the code in a chat instead of saying it aloud","Wait an hour and then read it"]'::jsonb, 10, '"Refuse, then verify the request through your organisation’s known contact route"'::jsonb, null, 'A one-time code is a second factor. Real support does not need it.'),
  ('q-social-4', 'quiz-social-engineering', 'fill_blank', 'Verify an unexpected request through a second, ___ channel.', null, null, 10, '"separate"'::jsonb, '["separate","different","independent","trusted"]'::jsonb, 'Out-of-band verification uses a route the requester does not control.'),
  ('q-social-5', 'quiz-social-engineering', 'multiple_choice', 'Which detail is most suspicious in an invoice email?', null, '["A polite greeting","A PDF attachment","New bank details combined with urgency","A known supplier address"]'::jsonb, 10, '"New bank details combined with urgency"'::jsonb, null, 'A late change of payment details is a high-risk request that needs independent confirmation.'),
  ('q-social-6', 'quiz-social-engineering', 'true_false', 'Secrecy is a normal part of a genuine urgent request.', null, null, 10, 'false'::jsonb, null, 'Requests that demand silence are trying to stop you from checking with someone else.'),
  ('q-social-7', 'quiz-social-engineering', 'multiple_choice', 'A stranger asks you to buy gift cards and send the codes. What is this?', null, '["A secure way to send money","A normal refund process","A common scam","A tax requirement"]'::jsonb, 10, '"A common scam"'::jsonb, null, 'Gift-card codes are hard to trace and easy to spend. No legitimate organisation asks for them.'),
  ('q-social-8', 'quiz-social-engineering', 'fill_blank', 'Social engineering attacks people by exploiting ___ rather than technical flaws.', null, null, 10, '"emotions"'::jsonb, '["emotions","trust","psychology","feelings"]'::jsonb, 'The attacker creates urgency, fear or trust so you skip the check you would normally make.'),
  ('q-recovery-1', 'quiz-account-recovery', 'multiple_choice', 'Where is the safest place for recovery codes?', null, '["A screenshot in your photo gallery","A password manager or a printed copy in a safe place","An email draft to yourself","A note stuck to your monitor"]'::jsonb, 10, '"A password manager or a printed copy in a safe place"'::jsonb, null, 'Keep recovery codes separate from the account and out of public view.'),
  ('q-recovery-2', 'quiz-account-recovery', 'true_false', 'A recovery email address should be one you still control and check.', null, null, 10, 'true'::jsonb, null, 'An abandoned recovery address can block you when you need it most.'),
  ('q-recovery-3', 'quiz-account-recovery', 'multiple_choice', 'You receive a password-reset email you did not request. What is the best first step?', null, '["Click the link to see what happens","Ignore it forever","Sign in directly, review active sessions and consider changing the password","Reply to the email asking who sent it"]'::jsonb, 10, '"Sign in directly, review active sessions and consider changing the password"'::jsonb, null, 'The email may mean someone has your password. Check from a route you trust.'),
  ('q-recovery-4', 'quiz-account-recovery', 'fill_blank', 'Recovery codes are usually ___ codes: each one should be used only once.', null, null, 10, '"one-time"'::jsonb, '["one-time","one time","single-use","single use"]'::jsonb, 'Using a code once limits the damage if it is later seen by someone else.'),
  ('q-recovery-5', 'quiz-account-recovery', 'multiple_choice', 'Which recovery method resists phishing best?', null, '["A code sent by SMS","A security question","A passkey or hardware security key","A link sent by email"]'::jsonb, 10, '"A passkey or hardware security key"'::jsonb, null, 'Passkeys and hardware keys are bound to the real service, so a fake page cannot collect them.'),
  ('q-recovery-6', 'quiz-account-recovery', 'true_false', 'Support staff may ask you for a recovery code to verify your identity.', null, null, 10, 'false'::jsonb, null, 'No legitimate support agent needs a recovery code or one-time code.'),
  ('q-recovery-7', 'quiz-account-recovery', 'multiple_choice', 'Your account was taken over. What should you secure first?', null, '["Your social media profile","The email account that can reset everything else","Your photo backup","Your shopping wish list"]'::jsonb, 10, '"The email account that can reset everything else"'::jsonb, null, 'Email is the recovery route for most other accounts, so secure it first.'),
  ('q-recovery-8', 'quiz-account-recovery', 'fill_blank', 'After a suspected takeover, review active ___ and sign out any you do not recognise.', null, null, 10, '"sessions"'::jsonb, '["sessions","devices","logins"]'::jsonb, 'An attacker may keep access through an existing session even after a password change.'),
  ('q-mobile-1', 'quiz-mobile-safety', 'multiple_choice', 'Which lock-screen setup is strongest?', null, '["No passcode, for speed","A four-digit pattern shared with friends","A long PIN or passcode with a short auto-lock delay","A photo of your ID as the wallpaper"]'::jsonb, 10, '"A long PIN or passcode with a short auto-lock delay"'::jsonb, null, 'Length and a short timeout make a lost phone harder to open.'),
  ('q-mobile-2', 'quiz-mobile-safety', 'true_false', 'Installing apps from random websites is as safe as using an official app store.', null, null, 10, 'false'::jsonb, null, 'Sideloaded apps skip store review and may not receive normal update checks.'),
  ('q-mobile-3', 'quiz-mobile-safety', 'multiple_choice', 'A simple game asks for contacts, microphone and SMS access. What should you do?', null, '["Allow everything so the game works","Deny the unnecessary permissions and consider a different app","Share only your contacts","Turn off the lock screen"]'::jsonb, 10, '"Deny the unnecessary permissions and consider a different app"'::jsonb, null, 'Permissions should match the app’s job. A game does not need your messages.'),
  ('q-mobile-4', 'quiz-mobile-safety', 'fill_blank', 'Install operating-system updates to receive security ___.', null, null, 10, '"patches"'::jsonb, '["patches","fixes","updates"]'::jsonb, 'Updates close known holes before attackers can use them.'),
  ('q-mobile-5', 'quiz-mobile-safety', 'multiple_choice', 'You lose your phone. What should you do first?', null, '["Wait a day to see if it turns up","Post your phone number publicly","Use find-and-lock tools, then secure your main email account","Buy a new phone before doing anything"]'::jsonb, 10, '"Use find-and-lock tools, then secure your main email account"'::jsonb, null, 'Remote locking and securing email limit what someone can do with the device.'),
  ('q-mobile-6', 'quiz-mobile-safety', 'true_false', 'A public USB charging port can carry data, not just power.', null, null, 10, 'true'::jsonb, null, 'Unknown charging ports can try to connect to the device. Use your own charger or a power-only adapter.'),
  ('q-mobile-7', 'quiz-mobile-safety', 'multiple_choice', 'Which permissions deserve the most caution for a simple flashlight app?', null, '["Vibration and screen brightness","Contacts, location and microphone","Wi-Fi and Bluetooth status","Battery level"]'::jsonb, 10, '"Contacts, location and microphone"'::jsonb, null, 'A flashlight has no reason to read personal data or listen to the room.'),
  ('q-mobile-8', 'quiz-mobile-safety', 'fill_blank', 'Turn on automatic screen ___ so a lost phone protects itself.', null, null, 10, '"lock"'::jsonb, '["lock","locking","lock screen","auto-lock"]'::jsonb, 'A short automatic lock keeps the phone closed when it is out of your hands.'),
  ('q-malware-1', 'quiz-malware-defense', 'multiple_choice', 'Which attachment is most suspicious?', null, '["agenda.pdf","photo.jpg","invoice.pdf.exe","notes.txt"]'::jsonb, 10, '"invoice.pdf.exe"'::jsonb, null, 'The real extension is .exe. The .pdf part is only a disguise.'),
  ('q-malware-2', 'quiz-malware-defense', 'true_false', 'A virus warning pop-up with a phone number is a reliable security tool.', null, null, 10, 'false'::jsonb, null, 'Real security tools do not sell support through a pop-up. Close it and check from your own settings.'),
  ('q-malware-3', 'quiz-malware-defense', 'multiple_choice', 'You opened a strange attachment and the device starts behaving oddly. What is the best first step?', null, '["Keep using it and ignore the changes","Disconnect from the network and run a trusted scan","Forward the attachment to friends","Reply to the sender for instructions"]'::jsonb, 10, '"Disconnect from the network and run a trusted scan"'::jsonb, null, 'Containment limits spread and gives you time to check the device.'),
  ('q-malware-4', 'quiz-malware-defense', 'fill_blank', 'Only install software from official stores or the vendor’s own ___.', null, null, 10, '"website"'::jsonb, '["website","site","source"]'::jsonb, 'Official channels reduce the chance of bundled or modified installers.'),
  ('q-malware-5', 'quiz-malware-defense', 'multiple_choice', 'Which can be a sign of malware?', null, '["Faster battery charging","New unknown apps and pop-ups that keep returning","A new wallpaper you chose","An app update from the official store"]'::jsonb, 10, '"New unknown apps and pop-ups that keep returning"'::jsonb, null, 'Unexpected changes are worth checking from the device’s own settings.'),
  ('q-malware-6', 'quiz-malware-defense', 'true_false', 'A tested backup can help you recover without paying a ransom.', null, null, 10, 'true'::jsonb, null, 'A recent backup you can restore removes much of the attacker’s leverage.'),
  ('q-malware-7', 'quiz-malware-defense', 'multiple_choice', 'A document asks you to enable macros before it will show its content. What should you do?', null, '["Enable them so the document opens","Do not enable them; verify the document through a known contact","Send it to a friend to test","Disable your security software first"]'::jsonb, 10, '"Do not enable them; verify the document through a known contact"'::jsonb, null, 'Macros can run code. Treat an unexpected prompt as a reason to verify the source.'),
  ('q-malware-8', 'quiz-malware-defense', 'fill_blank', 'Keep your system and apps ___ to close known security holes.', null, null, 10, '"updated"'::jsonb, '["updated","patched","current"]'::jsonb, 'Updates remove known weaknesses, so attackers have fewer ways in.')
on conflict (id) do update set quiz_id = excluded.quiz_id, type = excluded.type, prompt = excluded.prompt, code_snippet = excluded.code_snippet, options = excluded.options, points = excluded.points, correct_answer = excluded.correct_answer, accepted_answers = excluded.accepted_answers, explanation = excluded.explanation;

insert into public.challenges (id, slug, title, category, difficulty, points, prompt, payload, answer_type, options, correct_option_id, flag_hash, accepted_flag_hashes, explanation, estimated_minutes) values
  ('chal-social-payment', 'quiet-payment-change', 'The quiet payment change', 'social', 'beginner', 110, 'Which hostname does this payment request really use? Enter it exactly.', '{"type":"email","from":"Maya Chen <maya.chen@example-corp.co>","subject":"Quick favour — new supplier details","body":"I am in meetings all day. Please update the supplier’s bank details and send the payment today. Use the secure portal here: https://portal.example-supplier.co/pay\n\nKeep this between us until it is done.\n\nMaya"}'::jsonb, 'identification', '[]'::jsonb, '', public.challenge_flag_hash('portal.example-supplier.co'), array[public.challenge_flag_hash('portal.example-supplier.co')]::text[], 'The request combines a payment change, urgency and secrecy. Confirm it by calling a known contact, never through the link.', 3),
  ('chal-social-gift-card', 'gift-card-favour', 'The gift-card favour', 'social', 'beginner', 100, 'A message from a manager asks for gift cards and secrecy. What is the safest response?', '{"type":"text","content":"“I’m stuck in a meeting and need a favour. Buy four $100 gift cards and send me the codes. Keep this between us.”"}'::jsonb, 'multiple_choice', '[{"id":"opt-a","label":"Verify the request with the person through a known number, then decide"},{"id":"opt-b","label":"Buy the cards and send the codes quickly"},{"id":"opt-c","label":"Send photos of the cards but keep the receipt"},{"id":"opt-d","label":"Reply asking for a different payment method"}]'::jsonb, 'opt-a', '', '{}'::text[], 'Gift-card requests are a common impersonation scam. Verify through a known number before spending anything.', 2),
  ('chal-social-callback', 'call-the-number', 'Call the number', 'social', 'beginner', 90, 'Calling back the number shown in a suspicious message is a safe way to verify it.', '{"type":"text","content":"Your parcel could not be delivered. Call 555-0100 immediately or it will be returned."}'::jsonb, 'true_false', '[{"id":"tf-true","label":"True"},{"id":"tf-false","label":"False"}]'::jsonb, 'tf-false', '', '{}'::text[], 'The number may belong to the attacker. Find the organisation’s real contact details yourself.', 2),
  ('chal-recovery-codes', 'recovery-code-storage', 'Where do the codes go?', 'passwords', 'beginner', 100, 'Where should recovery codes be stored?', '{"type":"text","content":"Your account is locked and your phone is unavailable. You need the recovery codes you saved when the account was created."}'::jsonb, 'multiple_choice', '[{"id":"opt-a","label":"A screenshot in the same phone’s photo gallery"},{"id":"opt-b","label":"A password manager or a printed copy in a safe place"},{"id":"opt-c","label":"An email draft sent to the same account"},{"id":"opt-d","label":"A public note in a shared document"}]'::jsonb, 'opt-b', '', '{}'::text[], 'Store recovery codes separately from the device and account they unlock.', 2),
  ('chal-recovery-reset', 'unexpected-reset', 'The unexpected reset', 'passwords', 'beginner', 90, 'A password-reset email you did not request can be ignored because nothing has happened yet.', '{"type":"email","from":"Account Security <security@example-mail.co>","subject":"Reset your password","body":"We received a request to reset your password. If this was not you, you can ignore this message."}'::jsonb, 'true_false', '[{"id":"tf-true","label":"True"},{"id":"tf-false","label":"False"}]'::jsonb, 'tf-false', '', '{}'::text[], 'An unexpected reset can mean someone has your password. Sign in directly and review sessions.', 2),
  ('chal-recovery-session', 'sign-out-the-stranger', 'Sign out the stranger', 'passwords', 'intermediate', 120, 'Which device name should you sign out first? Enter it exactly.', '{"type":"logs","lines":["device            location    last active","Maya-Phone        Home        2 minutes ago","Office-Laptop     Office      1 hour ago","Unknown-Windows   Unknown     1 minute ago"]}'::jsonb, 'identification', '[]'::jsonb, '', public.challenge_flag_hash('Unknown-Windows'), array[public.challenge_flag_hash('unknown-windows'), public.challenge_flag_hash('unknown windows')]::text[], 'The unknown device was active most recently. Revoke it, then change the password and review other sessions.', 3),
  ('chal-mobile-permissions', 'photo-editor-permissions', 'The photo editor’s requests', 'web', 'beginner', 100, 'A free photo editor asks for contacts, SMS and microphone access. What is the safest choice?', '{"type":"text","content":"Photo Editor Pro\n\nPermissions requested:\n• Contacts\n• SMS\n• Microphone\n• Photos"}'::jsonb, 'multiple_choice', '[{"id":"opt-a","label":"Allow everything so the app works properly"},{"id":"opt-b","label":"Deny the unnecessary permissions and consider a simpler app"},{"id":"opt-c","label":"Allow contacts only, because that is less sensitive"},{"id":"opt-d","label":"Turn off the lock screen while using it"}]'::jsonb, 'opt-b', '', '{}'::text[], 'A photo editor needs photo access. Contacts, SMS and microphone do not match its job.', 2),
  ('chal-mobile-charger', 'public-charger', 'The public charger', 'network', 'beginner', 90, 'A public USB charging port can only deliver power, never data.', '{"type":"text","content":"Airport charging station\n\nUSB ports are provided for passenger convenience. Plug in any cable to charge your device."}'::jsonb, 'true_false', '[{"id":"tf-true","label":"True"},{"id":"tf-false","label":"False"}]'::jsonb, 'tf-false', '', '{}'::text[], 'Unknown USB ports can try to connect to the device. Use your own charger or a power-only adapter.', 2),
  ('chal-mobile-autolock', 'auto-lock-setting', 'The unlocked phone', 'forensics', 'beginner', 100, 'Which setting should be changed first? Enter the setting name exactly.', '{"type":"code","language":"text","code":"Security settings\nAuto-Lock: Never\nRequire passcode: After 4 hours\nFind My Device: Off"}'::jsonb, 'identification', '[]'::jsonb, '', public.challenge_flag_hash('Auto-Lock'), array[public.challenge_flag_hash('auto-lock'), public.challenge_flag_hash('auto lock'), public.challenge_flag_hash('autolock')]::text[], 'Auto-Lock should be short so a lost phone closes itself. Find My Device should also be enabled.', 3),
  ('chal-malware-attachment', 'double-extension', 'The double extension', 'forensics', 'beginner', 110, 'Which attachment should you not open?', '{"type":"email","from":"Accounts <accounts@example-billing.co>","subject":"Invoice attached","body":"Please find the invoice attached.\n\nAttachments: invoice.pdf.exe (28 KB)"}'::jsonb, 'multiple_choice', '[{"id":"opt-a","label":"invoice.pdf.exe"},{"id":"opt-b","label":"agenda.pdf"},{"id":"opt-c","label":"photo.jpg"},{"id":"opt-d","label":"notes.txt"}]'::jsonb, 'opt-a', '', '{}'::text[], 'The real extension is .exe. The .pdf part is a disguise, not a document format.', 2),
  ('chal-malware-scanner', 'fake-scanner', 'The fake scanner', 'web', 'beginner', 100, 'A pop-up saying your device is infected and asking you to call a number is a trustworthy security alert.', '{"type":"text","content":"WARNING: 3 viruses found!\nCall support now: 555-0199\nDo not close this window."}'::jsonb, 'true_false', '[{"id":"tf-true","label":"True"},{"id":"tf-false","label":"False"}]'::jsonb, 'tf-false', '', '{}'::text[], 'Real security tools do not sell support through a pop-up. Close it and check your device’s own settings.', 2),
  ('chal-malware-extension', 'name-the-extension', 'Name the extension', 'forensics', 'intermediate', 150, 'Which file extension makes this attachment dangerous? Enter it with the dot.', '{"type":"text","content":"Attachment: statement.pdf.exe (28 KB)\nSender: billing@example-docs.co\nSubject: Your statement"}'::jsonb, 'identification', '[]'::jsonb, '', public.challenge_flag_hash('.exe'), array[public.challenge_flag_hash('.exe'), public.challenge_flag_hash('exe')]::text[], 'The last extension is .exe, so the file is executable. The .pdf text is only a disguise.', 3)
on conflict (id) do update set slug = excluded.slug, title = excluded.title, category = excluded.category, difficulty = excluded.difficulty, points = excluded.points, prompt = excluded.prompt, payload = excluded.payload, answer_type = excluded.answer_type, options = excluded.options, correct_option_id = excluded.correct_option_id, flag_hash = excluded.flag_hash, accepted_flag_hashes = excluded.accepted_flag_hashes, explanation = excluded.explanation, estimated_minutes = excluded.estimated_minutes;

insert into public.challenge_hints (id, challenge_id, text, point_cost) values
  ('hint-social-payment-1', 'chal-social-payment', 'Read the hostname in the link, not the display name.', 10),
  ('hint-social-payment-2', 'chal-social-payment', 'The host starts right after https:// and ends at the first slash.', 20),
  ('hint-social-gift-1', 'chal-social-gift-card', 'Think about why the sender wants secrecy.', 10),
  ('hint-social-gift-2', 'chal-social-gift-card', 'Use a contact route you already trust, not the message thread.', 20),
  ('hint-social-callback-1', 'chal-social-callback', 'Who chose the phone number in the message?', 10),
  ('hint-social-callback-2', 'chal-social-callback', 'Verification must use a route the sender does not control.', 20),
  ('hint-recovery-codes-1', 'chal-recovery-codes', 'The codes should survive losing the phone.', 10),
  ('hint-recovery-codes-2', 'chal-recovery-codes', 'Choose the option that is both private and separate.', 20),
  ('hint-recovery-reset-1', 'chal-recovery-reset', 'Why would someone request a reset for your account?', 10),
  ('hint-recovery-reset-2', 'chal-recovery-reset', 'The email itself is not proof of safety.', 20),
  ('hint-recovery-session-1', 'chal-recovery-session', 'Look for a device Maya would recognise.', 10),
  ('hint-recovery-session-2', 'chal-recovery-session', 'The suspicious entry has no personal name and a recent timestamp.', 20),
  ('hint-mobile-permissions-1', 'chal-mobile-permissions', 'Ask what the app actually needs to edit a photo.', 10),
  ('hint-mobile-permissions-2', 'chal-mobile-permissions', 'Least privilege means denying access that does not fit the task.', 20),
  ('hint-mobile-charger-1', 'chal-mobile-charger', 'USB carries more than electricity.', 10),
  ('hint-mobile-charger-2', 'chal-mobile-charger', 'A data connection can be offered over the same port.', 20),
  ('hint-mobile-autolock-1', 'chal-mobile-autolock', 'Which setting controls how long the phone stays open?', 10),
  ('hint-mobile-autolock-2', 'chal-mobile-autolock', 'The value “Never” is the immediate problem.', 20),
  ('hint-malware-attachment-1', 'chal-malware-attachment', 'Read the whole filename from the last dot.', 10),
  ('hint-malware-attachment-2', 'chal-malware-attachment', 'One file is an executable wearing a document name.', 20),
  ('hint-malware-scanner-1', 'chal-malware-scanner', 'Who benefits if you call the number?', 10),
  ('hint-malware-scanner-2', 'chal-malware-scanner', 'Trust the device’s own security settings, not a web page.', 20),
  ('hint-malware-extension-1', 'chal-malware-extension', 'Read the filename from the final dot.', 10),
  ('hint-malware-extension-2', 'chal-malware-extension', 'The dangerous part is the executable extension, not the document label.', 20)
on conflict (id) do update set challenge_id = excluded.challenge_id, text = excluded.text, point_cost = excluded.point_cost;

insert into public.exercises (id, module_id, slug, title, language, kind, prompt, starter_code, solution, hints, xp_reward, validator) values
  ('ex-social-reply-to', 'mod-social-engineering', 'different-reply-to', 'Check the reply address', 'javascript', 'code', 'Complete usesDifferentReplyTo(fromDomain, replyToDomain) so it returns true when the two domains differ. This exercise is checked by pattern, not executed.', 'function usesDifferentReplyTo(fromDomain, replyToDomain) {
  // Return true when the two domains differ
}

console.log(usesDifferentReplyTo("example.com", "example.com"));', 'function usesDifferentReplyTo(fromDomain, replyToDomain) {
  return fromDomain !== replyToDomain;
}', '["Compare the two values with a strict inequality.","Return fromDomain !== replyToDomain;"]'::jsonb, 60, '{"required":["!==","return","function usesDifferentReplyTo"],"forbidden":["eval("],"minLength":70,"successMessage":"Correct — a mismatch between the two domains is worth checking."}'::jsonb),
  ('ex-recovery-mask', 'mod-account-recovery', 'mask-recovery-code', 'Mask a recovery code', 'javascript', 'code', 'Complete maskCode(code) so it returns a masked value ending with the last four characters. This exercise is checked by pattern, not executed.', 'function maskCode(code) {
  // Return a masked value that keeps only the last four characters
}

console.log(maskCode("ABCD-EFGH-IJKL"));', 'function maskCode(code) {
  return "…" + code.slice(-4);
}', '["Use a string method that takes characters from the end.","Return a prefix such as \"…\" plus code.slice(-4)."]'::jsonb, 60, '{"required":["slice","return","function maskCode"],"forbidden":["eval("],"minLength":70,"successMessage":"Correct — only the last four characters are shown."}'::jsonb),
  ('ex-mobile-permission', 'mod-mobile-safety', 'sensitive-permission', 'Flag sensitive permissions', 'javascript', 'code', 'Complete isSensitivePermission(name) so it returns true for contacts, microphone, camera or location. This exercise is checked by pattern, not executed.', 'function isSensitivePermission(name) {
  // Return true only for the four sensitive permissions
}

console.log(isSensitivePermission("camera"));', 'function isSensitivePermission(name) {
  return ["contacts", "microphone", "camera", "location"].includes(name);
}', '["Put the four permission names in an array.","Use the array.includes method and return its result."]'::jsonb, 60, '{"required":["includes","return","function isSensitivePermission"],"forbidden":["eval("],"minLength":90,"successMessage":"Correct — sensitive permissions are flagged for review."}'::jsonb),
  ('ex-malware-extension', 'mod-malware-defense', 'risky-attachment', 'Flag a risky attachment', 'javascript', 'code', 'Complete isRiskyAttachment(name) so it returns true when the name ends with .exe, .scr or .zip. This exercise is checked by pattern, not executed.', 'function isRiskyAttachment(name) {
  // Return true for risky extensions
}

console.log(isRiskyAttachment("invoice.pdf.exe"));', 'function isRiskyAttachment(name) {
  return [".exe", ".scr", ".zip"].some((ext) => name.endsWith(ext));
}', '["Check the end of the filename, not the beginning.","Use endsWith inside a some callback for the three extensions."]'::jsonb, 60, '{"required":["endsWith","return","function isRiskyAttachment"],"forbidden":["eval("],"minLength":90,"successMessage":"Correct — the risky extensions are caught before opening."}'::jsonb)
on conflict (id) do update set module_id = excluded.module_id, slug = excluded.slug, title = excluded.title, language = excluded.language, kind = excluded.kind, prompt = excluded.prompt, starter_code = excluded.starter_code, solution = excluded.solution, hints = excluded.hints, xp_reward = excluded.xp_reward, validator = excluded.validator;

insert into public.badges (id, slug, title, description, icon) values
  ('badge-social-spotter', 'social-spotter', 'Social spotter', 'Pass the social engineering quiz.', 'users'),
  ('badge-device-defender', 'device-defender', 'Device defender', 'Complete every lesson in Mobile safety.', 'smartphone'),
  ('badge-clean-machine', 'clean-machine', 'Clean machine', 'Pass the malware defense quiz.', 'bug-off')
on conflict (id) do update set slug = excluded.slug, title = excluded.title, description = excluded.description, icon = excluded.icon;

-- ---------------------------------------------------------------------------
-- 2. Badge-awarding RPCs (full definitions mirror supabase/schema.sql)
-- ---------------------------------------------------------------------------

create or replace function public.complete_lesson(
  p_lesson_id text,
  p_today date default current_date
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_lesson lessons%rowtype;
  v_streak integer;
  v_award jsonb;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_lesson from lessons where id = p_lesson_id;
  if not found then
    raise exception 'Lesson not found';
  end if;

  if not lesson_unlocked(v_user, p_lesson_id) then
    raise exception 'Lesson is locked';
  end if;

  if exists (
    select 1 from lesson_completions where user_id = v_user and lesson_id = p_lesson_id
  ) then
    return public.zero_award();
  end if;

  insert into lesson_completions (user_id, lesson_id) values (v_user, p_lesson_id);

  v_streak := touch_streak(v_user, p_today);
  v_award := award_xp(v_user, v_lesson.xp_reward, 'lesson', p_lesson_id);
  perform grant_badge(v_user, 'badge-first-lesson');
  if module_completed(v_user, v_lesson.module_id) then
    perform grant_badge(v_user, 'badge-module-master');
  end if;
  if v_lesson.module_id = 'mod-mobile-safety'
     and module_completed(v_user, v_lesson.module_id) then
    perform grant_badge(v_user, 'badge-device-defender');
  end if;
  if v_streak >= 7 then
    perform grant_badge(v_user, 'badge-streak-7');
  end if;

  return v_award;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: grade a quiz attempt
-- p_answers is an object map: { "<question_id>": <answer> }
-- ---------------------------------------------------------------------------
create or replace function public.submit_quiz_attempt(
  p_attempt_id uuid,
  p_answers jsonb,
  p_today date default current_date
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_attempt quiz_attempts%rowtype;
  v_quiz quizzes%rowtype;
  v_question quiz_questions%rowtype;
  v_answer text;
  v_norm text;
  v_expected text;
  v_correct boolean;
  v_score integer := 0;
  v_max integer := 0;
  v_pct integer;
  v_passed boolean;
  v_correct_count integer := 0;
  v_previous_pass boolean;
  v_streak integer;
  v_award jsonb;
  v_questions jsonb := '[]'::jsonb;
  v_explanations jsonb := '{}'::jsonb;
  v_correct_by_question jsonb := '{}'::jsonb;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_attempt
    from quiz_attempts
    where id = p_attempt_id and user_id = v_user
    for update;

  if not found then
    raise exception 'Quiz attempt not found';
  end if;
  if v_attempt.completed_at is not null then
    raise exception 'This quiz attempt was already submitted';
  end if;

  select * into v_quiz from quizzes where id = v_attempt.quiz_id;

  for v_question in
    select * from quiz_questions where quiz_id = v_attempt.quiz_id order by id
  loop
    v_answer := p_answers ->> v_question.id;
    v_norm := lower(btrim(regexp_replace(coalesce(v_answer, ''), '\s+', ' ', 'g')));

    if jsonb_typeof(v_question.correct_answer) = 'boolean' then
      v_correct := v_norm = lower(v_question.correct_answer::text);
    elsif v_question.accepted_answers is not null
      and jsonb_typeof(v_question.accepted_answers) = 'array'
      and jsonb_array_length(v_question.accepted_answers) > 0 then
      v_correct := v_norm <> '' and exists (
        select 1
        from jsonb_array_elements_text(v_question.accepted_answers) as accepted
        where lower(btrim(regexp_replace(accepted, '\s+', ' ', 'g'))) = v_norm
      );
    else
      v_expected := lower(btrim(regexp_replace(v_question.correct_answer #>> '{}', '\s+', ' ', 'g')));
      v_correct := v_norm <> '' and v_norm = v_expected;
    end if;

    v_max := v_max + v_question.points;
    if v_correct then
      v_score := v_score + v_question.points;
      v_correct_count := v_correct_count + 1;
    end if;

    v_questions := v_questions || jsonb_build_array(
      jsonb_build_object(
        'id', v_question.id,
        'quiz_id', v_question.quiz_id,
        'type', v_question.type,
        'prompt', v_question.prompt,
        'code_snippet', v_question.code_snippet,
        'options', v_question.options,
        'points', v_question.points
      )
    );
    v_explanations := v_explanations || jsonb_build_object(v_question.id, v_question.explanation);
    v_correct_by_question := v_correct_by_question || jsonb_build_object(v_question.id, v_correct);
  end loop;

  v_pct := case when v_max = 0 then 0 else round(v_score::numeric * 100 / v_max)::integer end;
  v_passed := v_max > 0 and v_pct >= v_quiz.pass_score;

  -- Timed quizzes auto-submit on expiry; an attempt submitted after the limit
  -- can no longer pass, so it cannot award XP or badges.
  if v_quiz.time_limit_seconds is not null and (extract(epoch from (now() - v_attempt.started_at)) * 1000) > (v_quiz.time_limit_seconds * 1000) then
    v_passed := false;
  end if;

  select exists (
    select 1 from quiz_attempts
    where user_id = v_user and quiz_id = v_quiz.id and passed and id <> p_attempt_id
  ) into v_previous_pass;

  update quiz_attempts
  set completed_at = now(),
      score = v_score,
      max_score = v_max,
      passed = v_passed,
      answers = p_answers
  where id = p_attempt_id
  returning * into v_attempt;

  v_streak := touch_streak(v_user, p_today);
  v_award := jsonb_build_object(
    'xp_awarded', 0,
    'xp', (select xp from profiles where id = v_user),
    'level', (select level from profiles where id = v_user),
    'previous_level', (select level from profiles where id = v_user),
    'leveled_up', false
  );

  if v_passed and not v_previous_pass then
    v_award := award_xp(v_user, v_quiz.xp_reward, 'quiz', v_quiz.id);
    if v_quiz.id = 'quiz-phishing' then
      perform grant_badge(v_user, 'badge-phish-spotter');
    end if;
    if v_quiz.id = 'quiz-social-engineering' then
      perform grant_badge(v_user, 'badge-social-spotter');
    end if;
    if v_quiz.id = 'quiz-malware-defense' then
      perform grant_badge(v_user, 'badge-clean-machine');
    end if;
  end if;
  if v_passed and v_pct = 100 then
    perform grant_badge(v_user, 'badge-quiz-ace');
  end if;
  if v_streak >= 7 then
    perform grant_badge(v_user, 'badge-streak-7');
  end if;

  return v_award || jsonb_build_object(
    'attempt', to_jsonb(v_attempt),
    'questions', v_questions,
    'explanations', v_explanations,
    'correct_count', v_correct_count,
    'correct_by_question', v_correct_by_question
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Refresh the badge-awarding RPCs
-- ---------------------------------------------------------------------------
-- Recreating a function restores its default PUBLIC/anon grants, so close
-- those again and grant only authenticated callers.
revoke all on function public.complete_lesson(text, date) from public, anon;
grant execute on function public.complete_lesson(text, date) to authenticated;

revoke all on function public.submit_quiz_attempt(uuid, jsonb, date) from public, anon;
grant execute on function public.submit_quiz_attempt(uuid, jsonb, date) to authenticated;

commit;
