export const DEFAULT_JOB_ROLES = [
  ['MERN Stack Developer', 'mern-stack-developer', 'Full Stack'],
  ['Frontend Developer', 'frontend-developer', 'Frontend'],
  ['Backend Developer', 'backend-developer', 'Backend'],
  ['Full Stack Developer', 'full-stack-developer', 'Full Stack'],
  ['Python Developer', 'python-developer', 'Backend'],
  ['Java Developer', 'java-developer', 'Backend'],
  ['Data Analyst', 'data-analyst', 'Data'],
  ['Software Engineer', 'software-engineer', 'Engineering'],
  ['HR Interview', 'hr-interview', 'Human Resources']
];

export async function seedJobRoles(JobRole) {
  let created = 0;
  for (const [title, slug, category] of DEFAULT_JOB_ROLES) {
    const result = await JobRole.updateOne(
      { slug },
      { $setOnInsert: { title, slug, category, description: `${title} interview role`, supportedExperienceLevels: ['Fresher', 'Entry Level', 'Intermediate', 'Experienced'], isCustom: false, isActive: true, defaultSkills: [] } },
      { upsert: true }
    );
    if (result.upsertedCount) created += 1;
  }
  return { created, total: DEFAULT_JOB_ROLES.length };
}
