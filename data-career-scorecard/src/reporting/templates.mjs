// Proposed default copy for gaps, next steps and the 7-day plan.
// Placeholders: {role} {sql} {bi} {analysis} {industry} {gap1} {gap2}.
// Claude may replace this prose with candidate-specific narrative (see
// prompts/recommendations.md); every replacement passes the guardrails.

export const CATEGORY_COPY = {
  career_clarity: {
    whyItMatters:
      'Without a clear target role, it is hard to choose what to learn, which projects to build, or how to position yourself. Most other parts of the search depend on this decision.',
    closingImpact:
      'A clear target makes your learning, projects, resume, and applications point in the same direction.',
    nextBestAction:
      'Commit to one target role this week and map your background to its day-to-day responsibilities before adding new skills.',
    plan: [
      { objective: 'Pick one target role', action: 'Read 10 current {role} job postings in {industry} and highlight the tasks, tools, and outcomes that repeat.', deliverable: 'A one-page list of the 5 most common responsibilities and the 5 most common tools.' },
      { objective: 'Map your background to the role', action: 'List three problems you solved in past jobs that involved numbers, reports, processes, or decisions, and match each one to a responsibility from your list.', deliverable: 'A background-to-role map with three truthful matches.' },
      { objective: 'Narrow your target market', action: 'Choose one industry or company type where your background gives you context, and list 15 companies in it that hire for {role} work.', deliverable: 'A target list of 15 companies with one reason for each.' },
      { objective: 'Write your positioning statement', action: 'Write a two-sentence statement covering the role you want, the problems you can solve, and the experience you bring.', deliverable: 'A positioning statement you can reuse on LinkedIn and in outreach.' },
      { objective: 'Validate your direction', action: 'Send short messages to two people working in {role} roles asking what a typical week looks like.', deliverable: 'Two sent messages and notes on any replies.' },
      { objective: 'Confirm your skill priorities', action: 'Compare your current skills against your responsibilities list and mark each one as have, partial, or missing.', deliverable: 'A ranked list of the three skills to build first.' },
    ],
  },
  technical_foundation: {
    whyItMatters:
      'Employers need to see that you can handle core tasks such as querying, cleaning, and visualizing data on your own. Projects and technical interviews depend on these basics.',
    closingImpact:
      'Independent ability in a small set of core tools lets you build credible projects and handle technical screens.',
    nextBestAction:
      'Spend the next week on independent {sql} and data cleaning practice using business questions, rather than starting another course.',
    plan: [
      { objective: 'Write SQL independently', action: 'Write five {sql} queries that answer business questions using a sales dataset, then explain the findings in three concise business recommendations.', deliverable: 'A file with five queries, their results, and three recommendations.' },
      { objective: 'Practice data cleaning', action: 'Take a messy public dataset, document how you handle missing values, duplicates, and inconsistent formats, and save the cleaned version.', deliverable: 'A cleaned dataset and a short cleaning log.' },
      { objective: 'Build a focused dashboard', action: 'Build one {bi} dashboard page with three visuals that answer one business question from your cleaned data.', deliverable: 'A one-page dashboard and a screenshot of it.' },
      { objective: 'Apply practical statistics', action: 'Calculate averages, medians, and percent change for two segments in your data and write what the difference means for the business.', deliverable: 'A short written comparison with the numbers that support it.' },
      { objective: 'Strengthen joins and aggregations', action: 'Write three {sql} queries that combine at least two tables and group results by a business dimension such as region or month.', deliverable: 'Three working queries with a one-line explanation each.' },
      { objective: 'Apply {analysis} to a real task', action: 'Repeat one of your earlier analyses using {analysis} and note what was faster or clearer.', deliverable: 'A short script or workbook plus your notes.' },
    ],
  },
  project_proof: {
    whyItMatters:
      'Projects show employers that you can solve business problems, not just use tools. Without them, your skills are hard to verify.',
    closingImpact:
      'One or two strong, business-focused projects give you proof to use on your resume, on LinkedIn, and in interviews.',
    nextBestAction:
      'Build one complete, business-focused project that ends in clear recommendations, then make it easy for employers to review.',
    plan: [
      { objective: 'Choose a business question', action: 'Pick one realistic business question in {industry}, such as what drives repeat customers, delays, or rising costs, and find a public dataset that can answer it.', deliverable: 'A one-paragraph project brief with the question, the dataset, and who would use the answer.' },
      { objective: 'Prepare and analyze the data', action: 'Clean the dataset and run the analysis needed to answer your question using {sql} or a spreadsheet.', deliverable: 'A cleaned dataset and your analysis queries or formulas.' },
      { objective: 'Visualize the findings', action: 'Create three clear visuals in {bi} that each support one finding.', deliverable: 'Three labeled visuals, each with a one-sentence takeaway.' },
      { objective: 'Turn findings into recommendations', action: 'Write three business recommendations based on your findings, each tied to a specific number.', deliverable: 'A one-page summary of findings and recommendations.' },
      { objective: 'Publish a reviewable case study', action: 'Write the project up as a short case study covering the problem, approach, findings, and recommendations. Leave out any confidential employer data.', deliverable: 'A shareable case study link or document.' },
      { objective: 'Get feedback', action: 'Ask one working analyst or peer to review your case study and point out anything unclear.', deliverable: 'A list of feedback points and the changes you made.' },
    ],
  },
  data_storytelling: {
    whyItMatters:
      'Analysis creates value only when someone can act on it. Hiring managers look for candidates who can explain why findings matter and what to do next.',
    closingImpact:
      'Clear, decision-oriented communication turns your technical work into evidence of business impact.',
    nextBestAction:
      'Rework your strongest project so it leads with the decision it supports and ends with specific recommendations.',
    plan: [
      { objective: 'Lead with the decision', action: 'Rewrite the summary of your strongest project so it opens with the decision it supports, followed by the evidence.', deliverable: 'A five-sentence executive summary.' },
      { objective: 'Explain without jargon', action: 'Record a two-minute explanation of your project for a manager with no technical background.', deliverable: 'A recording plus a list of the jargon you removed.' },
      { objective: 'Move from finding to recommendation', action: 'For three findings, write a statement on why each one matters and what the business should do next.', deliverable: 'Three finding, impact, and action statements.' },
      { objective: 'Make the dashboard decision-oriented', action: 'Give your dashboard or slides a title that states the main insight, and add a short recommendations panel.', deliverable: 'An updated dashboard or slide with an insight-led title.' },
      { objective: 'Prepare for stakeholder questions', action: 'Write down five questions a manager might ask about your analysis and answer each one in two sentences.', deliverable: 'A five-question stakeholder Q&A.' },
      { objective: 'Present it', action: 'Present your project to a friend or peer in five minutes and ask what decision they would make.', deliverable: 'Notes on whether your recommendation came through clearly.' },
    ],
  },
  resume_linkedin: {
    whyItMatters:
      'If your resume and LinkedIn do not clearly show the role you want and the value you bring, strong skills can still go unnoticed.',
    closingImpact:
      'Clear positioning helps recruiters and hiring managers see your fit quickly, which supports more callbacks from the same effort.',
    nextBestAction:
      'Reposition your resume and LinkedIn around the {role} work you can already do, using truthful accomplishments from your past roles and projects.',
    plan: [
      { objective: 'Align your headline', action: 'Replace any "aspiring" language with a headline that names the {role} work you do and the problems you solve.', deliverable: 'A new resume summary and LinkedIn headline.' },
      { objective: 'Translate past experience', action: 'Rewrite three bullets from past roles to show analysis, reporting, process improvement, or decisions you supported. Use only real results you can explain.', deliverable: 'Three rewritten bullets based on real work.' },
      { objective: 'Show evidence', action: 'Add a projects section with one or two projects, each with the business question, the tools used, and the main finding.', deliverable: 'An updated projects section.' },
      { objective: 'Make projects visible', action: 'Link your strongest project from your resume and feature it on your LinkedIn profile.', deliverable: 'A live project link in both places.' },
      { objective: 'Rewrite your LinkedIn About section', action: 'Write an About section that connects your background to {role} work and invites relevant conversations.', deliverable: 'A published About section.' },
      { objective: 'Test your positioning', action: 'Ask one person in the field to read your headline and summary and tell you which role they think you are targeting.', deliverable: 'Feedback notes and any final edits.' },
    ],
  },
  interview_readiness: {
    whyItMatters:
      'Interviews test whether you can explain your work, your reasoning, and your experience under pressure. Preparation here shapes how your other strengths come across.',
    closingImpact:
      'Structured stories and a confident project walkthrough help you turn more interviews into next rounds.',
    nextBestAction:
      'Prepare three STAR stories and a three-minute project walkthrough, then test them in a mock interview.',
    plan: [
      { objective: 'Prepare behavioral stories', action: 'Write three STAR stories from your real experience covering a problem you solved, a disagreement you handled, and a mistake you learned from.', deliverable: 'Three written STAR stories.' },
      { objective: 'Practice a project walkthrough', action: 'Write and rehearse a three-minute walkthrough of your strongest project: problem, approach, findings, and recommendation.', deliverable: 'A walkthrough script and one recorded practice run.' },
      { objective: 'Explain technical decisions', action: 'List three decisions you made in a project, such as how you handled missing data, and explain the tradeoff behind each.', deliverable: 'Three decision and tradeoff explanations.' },
      { objective: 'Simulate a take-home', action: 'Complete a timed, role-relevant take-home exercise on a public dataset in two hours or less.', deliverable: 'A finished take-home with a short summary of results.' },
      { objective: 'Run a mock interview', action: 'Ask a peer to run a 30-minute mock interview using common {role} interview questions.', deliverable: 'Notes on two strengths and two answers to improve.' },
      { objective: 'Tighten weak answers', action: 'Rewrite the two weakest answers from your mock interview and practice them out loud.', deliverable: 'Two improved answers.' },
    ],
  },
  job_search_strategy: {
    whyItMatters:
      'Sending more applications is not the same as running an effective search. Targeting, outreach, and tracking show you what is actually working.',
    closingImpact:
      'A focused, tracked search helps you spend your time on the channels that create real conversations.',
    nextBestAction:
      'Switch from volume to a tracked, targeted search that includes direct outreach beyond job boards.',
    plan: [
      { objective: 'Set up tracking', action: 'Create a tracker with columns for company, role, date applied, channel, callback, interview, and outcome, then log your recent applications.', deliverable: 'A working application tracker.' },
      { objective: 'Target the right roles', action: 'Pick 15 {role} openings that match your skills and background instead of applying to everything.', deliverable: 'A shortlist of 15 targeted roles.' },
      { objective: 'Reach out beyond job boards', action: 'Send five short, specific messages to people at your target companies about their team and its work.', deliverable: 'Five sent outreach messages.' },
      { objective: 'Tailor applications', action: 'Tailor your resume summary and top bullets for three of your shortlisted roles, then apply.', deliverable: 'Three tailored applications submitted.' },
      { objective: 'Follow up', action: 'Follow up on applications or messages that are more than a week old with a short, polite note.', deliverable: 'Follow-ups sent and logged in your tracker.' },
      { objective: 'Review conversion', action: 'Calculate your callback rate from your tracker and pick one change to test next week.', deliverable: 'Your callback rate and one written adjustment.' },
    ],
  },
};

export const REVIEW_DAY = {
  objective: 'Review progress and set next week\'s focus',
  action: 'Review what you produced this week for {focus}, update your portfolio, resume, or tracker with anything new, and choose the next two priorities.',
  deliverable: 'A short progress note listing completed deliverables and next week\'s focus.',
};

export const NEXT_STEP_COPY = {
  not_ready_yet: {
    label: 'Not ready yet',
    summary: 'Applying widely right now is likely to cost you time. Build your foundation first, starting with {gap1}.',
  },
  close_but_missing_critical_gaps: {
    label: 'Close but missing critical gaps',
    summary: 'You are making real progress, but {gap1} is likely holding you back. Close that gap before you scale up applications.',
  },
  competitive_but_poorly_positioned: {
    label: 'Already competitive but poorly positioned',
    summary: 'Your skills and proof are stronger than your positioning shows. The priority is helping employers see that value, starting with {gap1}.',
  },
  competitive_and_ready: {
    label: 'Competitive and ready to pursue opportunities strategically',
    summary: 'Your evidence supports pursuing opportunities now. Keep your search targeted and treat {gap1} as your main refinement.',
  },
};

export const PROVISIONAL_NOTICE =
  'This result is provisional because some evidence is still missing. Missing information is not treated as a lack of ability, and answering the open questions could change your score.';

export const LEVEL_PERSONALIZATION =
  'For your {role} goal, your strongest area right now is {best}, and the area most likely holding you back is {gap1}.';

export const CTA_INTRO = 'Based on your results, {gap1} is the area to focus on first for your {role} search.';

export function fill(template, vars) {
  return template.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : m));
}
