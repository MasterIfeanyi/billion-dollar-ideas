const sectionContainer = document.querySelector("#project-sections");
const TAG_ORDER = ["basic", "medium", "hardcore"];

function escapeText(value) {
  const element = document.createElement("span");
  element.textContent = value;
  return element.innerHTML;
}

function sectionName(tag) {
  const known = TAG_ORDER.find((item) => item === tag.toLowerCase());
  return known || tag;
}

function renderProjects(projects) {
  if (!projects.length) {
    sectionContainer.innerHTML = '<p class="empty-state">Projects will show up here soon.</p>';
    return;
  }

  const groups = new Map();
  for (const project of projects) {
    const key = sectionName(project.tag.trim());
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(project);
  }

  const orderedTags = [...groups.keys()].sort((a, b) => {
    const indexA = TAG_ORDER.indexOf(a.toLowerCase());
    const indexB = TAG_ORDER.indexOf(b.toLowerCase());
    if (indexA < 0 && indexB < 0) return a.localeCompare(b);
    if (indexA < 0) return 1;
    if (indexB < 0) return -1;
    return indexA - indexB;
  });

  sectionContainer.innerHTML = orderedTags.map((tag) => `
    <section class="project-section">
      <h2 class="section-heading">${escapeText(tag)} <span class="section-count">${groups.get(tag).length}</span></h2>
      <div class="project-grid">
        ${groups.get(tag).map((project) => `
          <a class="project-card" href="${escapeText(project.url)}" target="_blank" rel="noopener noreferrer">
            <span class="project-details">
              <strong class="project-title">${escapeText(project.title)}</strong>
              <span class="project-url">${escapeText(project.url)}</span>
            </span>
            <span class="project-arrow" aria-hidden="true">↗</span>
          </a>
        `).join("")}
      </div>
    </section>
  `).join("");
}

fetch("/api/projects")
  .then((response) => response.json())
  .then(renderProjects)
  .catch(() => { sectionContainer.innerHTML = '<p class="empty-state">Could not load projects. Start the local server and refresh.</p>'; });
