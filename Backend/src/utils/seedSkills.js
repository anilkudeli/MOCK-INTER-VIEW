export const BASE_SKILLS = [
  ['JavaScript', 'Programming Languages'], ['TypeScript', 'Programming Languages'], ['Python', 'Programming Languages'],
  ['Java', 'Programming Languages'], ['C++', 'Programming Languages'], ['React', 'Frontend'], ['Next.js', 'Frontend'],
  ['Node.js', 'Backend'], ['Express.js', 'Backend'], ['MongoDB', 'Databases'], ['PostgreSQL', 'Databases'],
  ['SQL', 'Databases'], ['Docker', 'DevOps'], ['Kubernetes', 'DevOps'], ['Git', 'Developer Tools'],
  ['AWS', 'Cloud'], ['Azure', 'Cloud'], ['REST APIs', 'Backend'], ['GraphQL', 'Backend'], ['System Design', 'Architecture']
];

export async function seedSkills(Skill) {
  let created = 0;
  for (const [name, category] of BASE_SKILLS) {
    const normalizedName = name.toLowerCase();
    const result = await Skill.updateOne(
      { normalizedName },
      { $setOnInsert: { name, normalizedName, category, aliases: [], isVerified: true } },
      { upsert: true }
    );
    if (result.upsertedCount) created += 1;
  }
  return { created, total: BASE_SKILLS.length };
}
