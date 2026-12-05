-- Initial seed data for testing
INSERT OR IGNORE INTO work_experience (
  id, company, role, location, start_date, end_date, description,
  highlights, lessons_learned, technologies, source_repo, include_in_resume,
  original_resume_bullets, resume_bullets, sort_order
) VALUES
(
  'google',
  'Google',
  'Full-Stack Software Engineer',
  NULL,
  '2022-06-01',
  '2026-08-01',
  'Scaled natural language understanding pipelines and user experience enhancements for Google Search.',
  '["Scaled natural language understanding (NLU) pipelines for shopping intents from 5 to 31 international locales.","Architected Java backend data pipelines and TypeScript/React UI enhancements for Autobuy product cards.","Spearheaded A/B testing initiatives during cross-functional Agile ceremonies.","Implemented an automated release scheduling system with integrated automated testing frameworks.","Partnered with product managers to design AI prompts for AI mode (AIM)."]',
  '[]',
  '["C++","Java","Python","TypeScript","React","SQL","Git"]',
  NULL,
  1,
  '[]',
  '[]',
  0
),
(
  'amazon',
  'Amazon (EC2)',
  'Software Engineer Intern',
  'Seattle, WA',
  '2021-05-01',
  '2021-08-01',
  'Designed and deployed proactive autoscaling solutions on AWS EC2.',
  '["Designed and deployed a proactive autoscaling algorithm on AWS EC2, cutting server provisioning latency by 20%.","Mitigated high-latency buffer times and sustained 99.99% enterprise system availability.","Conducted in-depth data analysis and facilitated technical code reviews."]',
  '[]',
  '["AWS","EC2","Java","Python","C++"]',
  NULL,
  1,
  '[]',
  '[]',
  1
),
(
  'delaware-state',
  'Delaware State University',
  'Computer Science Tutor & Teaching Assistant',
  NULL,
  '2019-01-01',
  '2022-05-01',
  'Facilitated small-group study sessions and provided one-on-one instruction in Data Structures.',
  '["Facilitated small-group study sessions and provided one-on-one instruction in Data Structures.","Guided students through foundational Computer Science concepts and provided ongoing peer mentorship.","Transitioned tutoring operations seamlessly across virtual collaboration tools."]',
  '[]',
  '["Python","Java","Data Structures"]',
  NULL,
  1,
  '[]',
  '[]',
  2
);

INSERT OR IGNORE INTO project_updates (
  id, repo_full_name, title, body, author_username
) VALUES
(
  'update-1',
  'BB00GIE/Portfolio',
  'Migrated backend to Cloudflare Pages & D1',
  'Successfully implemented serverless APIs using Cloudflare Pages Functions, SQLite D1 database, and R2 storage integration.',
  'BB00GIE'
);
