const search = document.querySelector("#tool-search");
const directory = search?.closest(".directory-search");

if (directory) {
  const rows = [...document.querySelectorAll(".ledger tbody tr")].map((row) => ({
    row,
    content: row.textContent.toLocaleLowerCase()
  }));
  const results = directory.querySelector(".directory-results");

  function updateDirectory() {
    const terms = search.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const { row, content } of rows) {
      const matches = terms.every((term) => content.includes(term));
      row.hidden = !matches;
      if (matches) shown++;
    }
    results.textContent = terms.length
      ? shown
        ? `${shown} of ${rows.length} tools match`
        : "No tools match this search."
      : `${rows.length} tools`;
  }

  search.addEventListener("input", updateDirectory);
  updateDirectory();
  directory.hidden = false;
}
