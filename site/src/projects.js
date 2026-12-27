// Search and filters for the all-projects table. Without JavaScript the whole table shows.
const form = document.querySelector(".directory-search");
if (form) {
  const search = form.querySelector("input");
  const program = form.querySelector("#filter-program");
  const status = form.querySelector("#filter-status");
  const results = form.querySelector(".directory-results");
  const rows = [...document.querySelectorAll(".all-projects tbody tr")].map((row) => ({
    row,
    content: row.textContent.toLocaleLowerCase()
  }));

  function update() {
    const terms = search.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const { row, content } of rows) {
      const matches = terms.every((term) => content.includes(term))
        && (!program.value || row.dataset.program.split(" ").includes(program.value))
        && (!status.value || row.dataset.status === status.value);
      row.hidden = !matches;
      if (matches) shown++;
    }
    results.textContent = shown === rows.length
      ? `${rows.length} projects`
      : shown ? `${shown} of ${rows.length} projects match` : "No projects match.";
  }

  for (const control of [search, program, status]) control.addEventListener("input", update);
  update();
  form.hidden = false;
}
