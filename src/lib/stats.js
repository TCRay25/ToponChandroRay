import { queryOne } from './db';

export function calculateExperienceLabel(startDate, today = new Date()) {
  if (!startDate) return '0 Months';

  const start = new Date(startDate);
  if (Number.isNaN(start.getTime()) || start > today) return '0 Months';

  let years = today.getFullYear() - start.getFullYear();
  let months = today.getMonth() - start.getMonth();

  if (today.getDate() < start.getDate()) {
    months -= 1;
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  if (years >= 1) {
    return `${years}+ ${years === 1 ? 'Year' : 'Years'}`;
  }

  const safeMonths = Math.max(months, 0);
  return `${safeMonths} ${safeMonths === 1 ? 'Month' : 'Months'}`;
}

export async function getPortfolioStats() {
  let profile = await queryOne(
    `SELECT career_start_date, account_created_at, created_at
     FROM public.users
     WHERE is_portfolio_profile = true AND deleted_at IS NULL
     ORDER BY created_at ASC LIMIT 1`
  );

  if (!profile) {
    profile = await queryOne(
      `SELECT career_start_date, account_created_at, created_at
       FROM public.users
       WHERE role = 'admin' AND deleted_at IS NULL
       ORDER BY created_at ASC LIMIT 1`
    );
  }

  const experienceStartDate =
    profile?.career_start_date || profile?.account_created_at || profile?.created_at;

  const [projectsRow, deliveredRow] = await Promise.all([
    queryOne(`SELECT COUNT(*)::int AS count FROM public.projects WHERE is_published IS DISTINCT FROM false`),
    queryOne(`SELECT COUNT(*)::int AS count FROM public.projects WHERE is_published IS DISTINCT FROM false AND is_delivered = true`),
  ]);

  const totalProjects = projectsRow?.count || 0;
  const delivered = deliveredRow?.count || 0;
  const deliveryRate = totalProjects > 0 ? Math.round((delivered / totalProjects) * 100) : 0;

  return {
    experience: calculateExperienceLabel(experienceStartDate),
    projects: totalProjects,
    deliveryRate,
  };
}
