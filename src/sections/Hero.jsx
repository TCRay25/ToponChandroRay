'use client';

import React, { useState, useEffect } from 'react';
import { FiArrowUpRight, FiDownload } from 'react-icons/fi';
import { projectsAPI } from '../utils/api';

export default function Hero({ setActiveTab, profile }) {
  const [projectCount, setProjectCount] = useState(0);
  const [deliveryRate, setDeliveryRate] = useState(100);
  const [yearsExp, setYearsExp] = useState(0);

  useEffect(() => {
    if (profile?.careerStartDate) {
      const startDate = new Date(profile.careerStartDate);
      const today = new Date();
      let years = today.getFullYear() - startDate.getFullYear();
      const m = today.getMonth() - startDate.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < startDate.getDate())) years--;
      setYearsExp(years > 0 ? years : 0);
    }
  }, [profile?.careerStartDate]);

  useEffect(() => {
    const fetchProjectData = async () => {
      try {
        const response = await projectsAPI.getAll();
        if (response.success) {
          const allProjects = response.data || [];
          setProjectCount(allProjects.length);
          if (allProjects.length > 0) {
            const deliveredCount = allProjects.filter((p) => p.isDelivered).length;
            const rate = Math.round((deliveredCount / allProjects.length) * 100);
            setDeliveryRate(rate);
          } else {
            setDeliveryRate(100);
          }
        }
      } catch (error) {
        console.error('Failed to fetch projects in Hero stats:', error);
      }
    };
    fetchProjectData();
  }, []);

  const rawStats = profile?.stats?.length
    ? profile.stats
    : [
        { value: `${yearsExp}+`, label: 'Years Experience' },
        { value: `${projectCount}+`, label: 'Projects Shipped' },
        { value: `${deliveryRate}%`, label: 'On-Time Delivery' },
      ];

  const stats = rawStats.map((stat) => {
    if (stat.label && stat.label.toLowerCase().includes('project')) {
      return { ...stat, value: `${projectCount}+` };
    }
    if (stat.label && stat.label.toLowerCase().includes('year')) {
      return { ...stat, value: `${yearsExp}+` };
    }
    if (stat.label && stat.label.toLowerCase().includes('delivery')) {
      return { ...stat, value: `${deliveryRate}%` };
    }
    return stat;
  });

  const isAvailable = profile?.heroSection?.availability?.isAvailable ?? true;
  const badgeText =
    profile?.heroSection?.availability?.badgeText || 'Available for New Projects';
  const headline =
    profile?.heroSection?.headline ||
    'Engineering scalable web applications built for speed, clarity, and real-world impact.';
  const description =
    profile?.heroSection?.description ||
    profile?.bio ||
    'I design and ship end-to-end digital products—from responsive React & Next.js interfaces to resilient cloud APIs and databases.';
  const portraitSrc =
    profile?.heroSection?.heroImageUrl || profile?.avatarUrl || '/default-profile.jpg';

  return (
    <section
      id="hero"
      className="relative w-full py-4 sm:py-12 lg:py-16"
    >
      <div className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-14 items-center">
        {/* Left Column — Editorial Typography & Actions */}
        <div className="lg:col-span-7 space-y-7 order-2 lg:order-1">
          <div className="flex flex-wrap items-center gap-3">
            {isAvailable && (
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-neutral-100 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {badgeText}
              </span>
            )}
            <span className="text-xs font-medium uppercase tracking-[0.16em] text-neutral-500 dark:text-neutral-400">
              {profile?.title || 'Software Engineer & Full-Stack Architect'}
            </span>
          </div>

          <div className="space-y-3 sm:space-y-4">
            <h1 className="text-3xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-[-0.035em] leading-[1.08] text-neutral-950 dark:text-white break-words">
              TOPON CHANDRO RAY
            </h1>
            <p className="text-lg sm:text-2xl font-medium tracking-[-0.02em] leading-snug text-neutral-700 dark:text-neutral-300 max-w-xl">
              {headline}
            </p>
          </div>

          <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-400 max-w-lg leading-relaxed">
            {description}
          </p>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              onClick={() => setActiveTab && setActiveTab(profile?.heroSection?.ctaUrl || 'projects')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors cursor-pointer"
            >
              {profile?.heroSection?.ctaText || 'View Selected Work'}
              <FiArrowUpRight className="text-base" />
            </button>

            <button
              onClick={() => setActiveTab && setActiveTab('contact')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-neutral-800 dark:text-neutral-200 border border-neutral-300 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors cursor-pointer"
            >
              Contact Me
            </button>

            {profile?.heroSection?.resumeUrl && (
              <a
                href={profile.heroSection.resumeUrl}
                target="_blank"
                rel="noopener noreferrer"
                download
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white transition-colors"
              >
                <FiDownload className="text-base" />
                Resume
              </a>
            )}
          </div>

          {/* Metrics Row */}
          <div className="grid grid-cols-3 gap-3 sm:gap-6 pt-6 sm:pt-7 border-t border-neutral-200 dark:border-neutral-800/90 max-w-lg">
            {stats.map((item, i) => (
              <div key={i} className="space-y-1 min-w-0">
                <p className="text-xl sm:text-3xl font-bold tracking-tight tabular-nums text-neutral-950 dark:text-white">
                  {item.value}
                </p>
                <p className="text-[11px] sm:text-xs font-medium text-neutral-500 dark:text-neutral-400 leading-tight">
                  {item.label}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column — Clean Architectural Portrait Frame */}
        <div className="lg:col-span-5 order-1 lg:order-2 flex justify-center lg:justify-end">
          <div className="relative w-full max-w-sm sm:max-w-md lg:max-w-none h-[320px] sm:h-[440px] lg:h-[520px] rounded-2xl overflow-hidden border border-neutral-200/90 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-900 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.16)] dark:shadow-[0_24px_60px_-15px_rgba(0,0,0,0.65)] group">
            <img
              src={portraitSrc}
              alt="TOPON CHANDRO RAY"
              className="w-full h-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.02]"
            />
            <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/55 via-black/15 to-transparent pointer-events-none" />
            <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-white">
              <div>
                <p className="text-xs font-semibold tracking-wide uppercase text-white/95">
                  Topon Chandro Ray
                </p>
                <p className="text-[11px] text-white/75">
                  {profile?.title || 'Software Engineer & Full-Stack Architect'}
                </p>
              </div>
              {isAvailable && (
                <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-white/15 backdrop-blur-md border border-white/20 text-white">
                  Open to work
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
