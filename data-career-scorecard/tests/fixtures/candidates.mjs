// FICTIONAL test candidates. None of these people exist. Answers, evidence
// and rationales are invented to exercise the scoring engine.
import { loadConfig } from '../../src/config.mjs';
import {
  createState, setTargetRole, setProfile, recordAnswer, recordEvidence, setRationale,
} from '../../src/assessment/state.mjs';

export const FIXED_NOW = '2026-01-15T10:00:00.000Z';
const opts = { now: FIXED_NOW };

/**
 * Build a state from a compact definition.
 * levels[categoryId] is either a number (applied to every subcriterion) or an
 * object { subcriterionId: level | null, _default: level }.
 */
export function buildCandidate(def) {
  const cfg = loadConfig();
  let s = createState({ sessionId: `fictional-${def.id}`, now: FIXED_NOW });
  if (def.role) s = setTargetRole(s, def.role, opts);
  if (def.profile) s = setProfile(s, def.profile, opts);
  for (const catId of cfg.categoryOrder) {
    const spec = def.levels[catId];
    if (spec === undefined) continue;
    s = recordAnswer(s, { categoryId: catId, text: def.answers?.[catId] || `Fictional answer covering ${cfg.categoryById[catId].name}.` }, opts);
    const rid = s.responses.at(-1).id;
    for (const sub of cfg.rubric.categories[catId]) {
      let level = typeof spec === 'number' || spec === null ? spec : (sub.id in spec ? spec[sub.id] : spec._default);
      if (level === undefined) continue;
      const note = def.notes?.[sub.id]
        || (level === null ? 'Not enough information yet' : `From answer ${rid}`);
      const e = { subcriterionId: sub.id, level, note, sourceAnswerIds: level === null ? [] : [rid] };
      if (sub.roleTools && level !== null && level > 0) e.tool = def.tool || 'python';
      s = recordEvidence(s, e, opts);
    }
  }
  for (const [catId, text] of Object.entries(def.rationales || {})) s = setRationale(s, catId, text, opts);
  return s;
}

export const CANDIDATES = {
  completeBeginner: {
    id: 'complete-beginner',
    title: 'Complete beginner',
    role: "I'm not sure yet",
    profile: { background: 'Retail sales associate for two years', industryExperience: 'Retail' },
    levels: {
      career_clarity: 1, technical_foundation: 1, project_proof: 0, data_storytelling: 1,
      resume_linkedin: 0, interview_readiness: 0, job_search_strategy: 0,
    },
    expected: { total: 12, level: 'Not Ready Yet', status: 'not_ready_yet', cta: 'foundation', provisional: false },
  },
  foundationStage: {
    id: 'foundation-stage',
    title: 'Foundation-stage candidate',
    role: 'Data Analyst',
    profile: { background: 'Retail store manager for five years', industryExperience: 'Retail', targetIndustry: 'retail and e-commerce' },
    answers: {
      career_clarity: 'I want to be a data analyst. I think the job is mostly building reports and dashboards. I run a store now and track sales and staffing every week.',
      technical_foundation: 'I use Excel every week for sales reports with pivot tables and VLOOKUP. I finished an intro SQL course but still need the tutorial open. I have not built a dashboard. No Python yet.',
      project_proof: 'I have done course exercises but no project of my own yet.',
      data_storytelling: 'I explain weekly numbers to my district manager, but mostly what happened, not what to do.',
      resume_linkedin: 'My resume is still a store manager resume. LinkedIn says aspiring data analyst.',
      interview_readiness: 'I have not practiced analyst interviews.',
      job_search_strategy: 'I have applied to a few postings on job boards. I do not track them.',
    },
    levels: {
      career_clarity: 2, technical_foundation: 2, project_proof: 1, data_storytelling: 1,
      resume_linkedin: 1, interview_readiness: 1, job_search_strategy: 1,
    },
    rationales: {
      career_clarity: 'Has picked Data Analyst and links store reporting to the role, but understands the job mainly as dashboards and has a broad industry target.',
      technical_foundation: 'Practical spreadsheet work every week. SQL is guided rather than independent, with no BI or Python practice yet.',
      project_proof: 'Course exercises only. No independent project that addresses a business problem yet.',
      data_storytelling: 'Explains what happened to a manager, but does not yet move from findings to recommendations.',
      resume_linkedin: 'Resume still reads as store management and LinkedIn uses "aspiring" language. Real analytical work from the current job is not yet translated.',
      interview_readiness: 'No interview practice yet and no project to walk through.',
      job_search_strategy: 'A few untracked job board applications with no targeting or outreach.',
    },
    expected: { total: 34, level: 'Foundation Stage', status: 'not_ready_yet', cta: 'foundation', provisional: false },
  },
  careerChanger: {
    id: 'career-changer',
    title: 'Career changer with transferable experience',
    role: 'Business Analyst',
    tool: 'excel_advanced_modeling',
    profile: { background: 'Operations coordinator at a regional hospital for six years', industryExperience: 'Healthcare operations', targetIndustry: 'healthcare' },
    answers: {
      career_clarity: 'Business analyst in healthcare. I already gather requirements from clinic managers and turn them into process changes, and I want to do that with data.',
      technical_foundation: 'I build Excel models for staffing and budgets on my own. SQL I can do basic SELECT and WHERE with help. I have made a couple of Tableau charts in a course.',
      project_proof: 'At work I rebuilt our patient scheduling tracker, but I have not written up any portfolio project.',
      data_storytelling: 'I present monthly operations reviews to department heads and recommended a scheduling change that they adopted.',
      resume_linkedin: 'My resume lists duties. I have started rewriting bullets to show the scheduling improvements.',
      interview_readiness: 'I have done behavioral interviews before for operations roles. Never a technical one.',
      job_search_strategy: 'I apply on LinkedIn when something looks close. No real tracking.',
    },
    levels: {
      career_clarity: 3,
      technical_foundation: { _default: 2, tf_spreadsheets: 4, tf_python_or_role_tools: 3 },
      project_proof: 1,
      data_storytelling: 3,
      resume_linkedin: { _default: 2, rl_transferable_experience: 3 },
      interview_readiness: { _default: 1, ir_behavioral: 3 },
      job_search_strategy: 1,
    },
    rationales: {
      career_clarity: 'Clear Business Analyst target in healthcare, with requirements gathering and process change that map directly to the role.',
      technical_foundation: 'Strong independent Excel modeling, accepted as the role-relevant analytical tool for a Business Analyst. SQL and BI are still guided.',
      project_proof: 'Has a relevant workplace improvement but no reviewable, written-up project yet. Confidential hospital data should not be published.',
      data_storytelling: 'Presents to department heads and has moved from finding to an adopted recommendation, which is strong decision-oriented evidence.',
      resume_linkedin: 'Transferable experience is real and partly translated. Bullets still lead with duties more than outcomes.',
      interview_readiness: 'Solid behavioral experience from past interviews. Technical explanation and take-home practice are early.',
      job_search_strategy: 'Applies only when a posting looks close, with no tracking, targeting, or outreach.',
    },
    expected: { total: 52, level: 'Building Proof', status: 'close_but_missing_critical_gaps', topGap: 'project_proof', cta: 'proof', provisional: false },
  },
  technicalNoProjects: {
    id: 'technical-no-projects',
    title: 'Technically capable candidate without projects',
    role: 'Data Analyst',
    profile: { background: 'Finished an analytics bootcamp, previously a bank teller' },
    levels: {
      career_clarity: 3, technical_foundation: 3, project_proof: 0, data_storytelling: 1,
      resume_linkedin: 1, interview_readiness: 1, job_search_strategy: 1,
    },
    expected: { total: 37, level: 'Foundation Stage', status: 'not_ready_yet', topGap: 'project_proof', cta: 'foundation', provisional: false },
  },
  portfolioWeakCommunication: {
    id: 'portfolio-weak-communication',
    title: 'Strong portfolio candidate with weak communication',
    role: 'Data Analyst',
    levels: {
      career_clarity: 3,
      technical_foundation: 3,
      project_proof: { _default: 3, pp_recommendations: 1 },
      data_storytelling: 1,
      resume_linkedin: 2,
      interview_readiness: 1,
      job_search_strategy: 2,
    },
    expected: { total: 56, level: 'Building Proof', status: 'close_but_missing_critical_gaps', topGap: 'data_storytelling', cta: 'proof', provisional: false },
  },
  strongSkillsWeakPositioning: {
    id: 'strong-skills-weak-positioning',
    title: 'Candidate with strong skills but ineffective positioning',
    role: 'Analytics Engineer',
    tool: 'dbt',
    levels: {
      career_clarity: 2, technical_foundation: 4, project_proof: 4, data_storytelling: 3,
      resume_linkedin: 1, interview_readiness: 2, job_search_strategy: 1,
    },
    expected: { total: 68, level: 'Interview-Ready With Gaps', status: 'competitive_but_poorly_positioned', topGap: 'resume_linkedin', cta: 'proof', provisional: false },
  },
  strongOverall: {
    id: 'strong-candidate',
    title: 'Candidate with strong overall readiness',
    role: 'Data Scientist',
    profile: { background: 'Supply chain analyst for four years who built Python forecasting tools for the planning team', industryExperience: 'Manufacturing and supply chain', targetIndustry: 'consumer goods and logistics' },
    answers: {
      career_clarity: 'Data scientist on a demand forecasting or supply chain team. I know the role is about framing problems, modeling, and getting planners to use the output.',
      technical_foundation: 'SQL and Python daily. I build Power BI dashboards for planners, use statistical tests for forecast accuracy, and clean ERP data constantly.',
      project_proof: 'Three portfolio projects, including a public demand forecasting case study with a write-up and recommendations. My visuals could be cleaner.',
      data_storytelling: 'I present forecast reviews to the VP of operations and my recommendation to change safety stock rules was adopted.',
      resume_linkedin: 'Resume shows outcomes like reduced stockouts. LinkedIn headline names data science and forecasting. Portfolio is linked in both.',
      interview_readiness: 'I have STAR stories ready and have done two take-homes. I still ramble when explaining model tradeoffs.',
      job_search_strategy: 'I target 20 companies, track every application, and have had three referral conversations this month.',
    },
    levels: {
      career_clarity: 4,
      technical_foundation: 4,
      project_proof: { _default: 4, pp_visual_communication: 3 },
      data_storytelling: 4,
      resume_linkedin: 3,
      interview_readiness: 3,
      job_search_strategy: 3,
    },
    rationales: {
      career_clarity: 'Specific Data Scientist target in demand forecasting, with a clear view of the role and a direct link from supply chain experience.',
      technical_foundation: 'Daily, independent use of SQL and Python, plus Power BI, practical statistics, and ERP data cleaning in real work.',
      project_proof: 'Three portfolio projects including a public case study with recommendations. Visual polish is the one area described as weaker.',
      data_storytelling: 'Presents to an executive audience and has a recommendation that changed company policy.',
      resume_linkedin: 'Outcome-focused bullets, a role-aligned headline, and a linked portfolio. Room to sharpen how forecasting impact is quantified, using only real results.',
      interview_readiness: 'STAR stories and take-home experience are in place. Explaining model tradeoffs concisely is the main improvement area.',
      job_search_strategy: 'Targeted list, full tracking, and active referral conversations.',
    },
    expected: { total: 91, level: 'Strong Candidate', status: 'competitive_and_ready', cta: 'strong', provisional: false },
  },
  insufficientEvidence: {
    id: 'insufficient-evidence',
    title: 'Candidate with insufficient evidence',
    role: 'Data Analyst',
    levels: {
      career_clarity: { cc_target_role: 3, cc_role_responsibilities: 2, cc_industry_targeting: null, cc_background_alignment: null },
      technical_foundation: { _default: null, tf_sql: 2 },
      project_proof: null,
      data_storytelling: null,
      resume_linkedin: null,
      interview_readiness: null,
      job_search_strategy: null,
    },
    expected: { total: 7, level: 'Not Ready Yet', status: 'not_ready_yet', cta: 'foundation', provisional: true },
  },
};
