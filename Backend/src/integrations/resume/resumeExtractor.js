export function extractDeterministic(text, skillsCatalog = []) {
  const normalized = text.replace(/\r/g, '').trim();
  const foundSkills = [];
  const textLower = normalized.toLowerCase();
  for (const skill of skillsCatalog) {
    const names = [skill.name, ...(skill.aliases || [])].filter(Boolean);
    if (names.some((name) => textLower.includes(String(name).toLowerCase()))) foundSkills.push(skill.name);
  }

  const email = normalized.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] || null;
  const phone = normalized.match(/(?:\+?\d{1,3}[ -]?)?(?:\(?\d{3}\)?[ -]?){2}\d{3,4}/)?.[0] || null;

  const education = [];
  const educationMatch = normalized.match(/(?:education|qualification)[\s\S]{0,600}/i)?.[0];
  if (educationMatch) {
    for (const line of educationMatch.split(/\n+/).map((item) => item.trim()).filter(Boolean).slice(1, 8)) {
      if (line.length >= 4) education.push({ text: line, extracted: true });
    }
  }

  const experience = [];
  const experienceMatch = normalized.match(/(?:experience|employment)[\s\S]{0,800}/i)?.[0];
  if (experienceMatch) {
    for (const line of experienceMatch.split(/\n+/).map((item) => item.trim()).filter(Boolean).slice(1, 10)) {
      if (line.length >= 4) experience.push({ text: line, extracted: true });
    }
  }

  return {
    skills: [...new Set(foundSkills)],
    education,
    experience,
    projects: [],
    contactInfo: { email, phone },
    parsingConfidence: foundSkills.length >= 3 ? 'medium' : foundSkills.length ? 'low' : 'unknown'
  };
}
