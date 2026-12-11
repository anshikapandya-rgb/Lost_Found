const SUPABASE_URL = "PASTE_YOUR_SUPABASE_PROJECT_URL";
const SUPABASE_ANON_KEY = "PASTE_YOUR_SUPABASE_ANON_KEY";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Escape user input so nobody can inject broken HTML
const esc = (text) =>
  String(text || "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));

/* ---------- 1. Pre-select Lost/Found on report.html ---------- */
const typeSelect = document.getElementById("report-type");
if (typeSelect) {
  const typeParam = new URLSearchParams(window.location.search).get("type");
  if (typeParam === "lost" || typeParam === "found") {
    typeSelect.value = typeParam;
  }
}

/* ---------- 2. Submit Report to Supabase (report.html) ---------- */
const reportForm = document.getElementById("report-form");
if (reportForm) {
  reportForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const newItem = {
      type: document.getElementById("report-type").value,
      name: document.getElementById("item-name").value.trim(),
      category: document.getElementById("item-category").value,
      location: document.getElementById("item-location").value,
      description: document.getElementById("item-desc").value.trim()
    };

    const { error } = await supabaseClient.from("items").insert([newItem]);

    if (error) {
      alert("Supabase error: " + error.message);
      return;
    }

    alert("Report submitted to Supabase!");
    window.location.href = "browse.html";
  });
}

/* ---------- 3. Load & Filter Live Items (browse.html) ---------- */
const itemsGrid = document.getElementById("items-grid");
if (itemsGrid) {
  const nameInput = document.getElementById("filter-name");
  const categorySelect = document.getElementById("filter-category");
  const locationSelect = document.getElementById("filter-location");
  const statusSelect = document.getElementById("filter-status");
  const clearBtn = document.getElementById("clear-filters");
  const countText = document.getElementById("items-count");

  const initialQ = new URLSearchParams(window.location.search).get("q") || "";
  if (initialQ && nameInput) nameInput.value = initialQ;

  let allItems = [];

  function renderItems() {
    const q = (nameInput?.value || "").trim().toLowerCase();
    const cat = categorySelect?.value || "";
    const loc = locationSelect?.value || "";
    const status = statusSelect?.value || "all";

    const filtered = allItems.filter((item) => {
      const matchText =
        !q ||
        (item.name || "").toLowerCase().includes(q) ||
        (item.description || "").toLowerCase().includes(q);
      const matchCat = !cat || item.category === cat;
      const matchLoc = !loc || item.location === loc;
      const matchStatus = status === "all" || item.type === status;
      return matchText && matchCat && matchLoc && matchStatus;
    });

    if (countText) {
      countText.textContent = `Showing ${filtered.length} of ${allItems.length} items`;
    }

    if (filtered.length === 0) {
      itemsGrid.innerHTML = `<div class="empty-box">No items match your search yet.</div>`;
      return;
    }

    itemsGrid.innerHTML = filtered
      .map(
        (item) => `
        <article class="item-card">
          <span class="badge ${item.type === "found" ? "found" : "lost"}">${esc(item.type)}</span>
          <h3 style="margin: 0 0 6px;">${esc(item.name)}</h3>
          <p style="margin: 0 0 8px; font-size: 0.85rem; color: #475569;">
            <strong>${esc(item.category)}</strong> • ${esc(item.location)}
          </p>
          <p style="margin: 0 0 14px; font-size: 0.92rem;">${esc(item.description)}</p>
          <button type="button" class="btn-dark" onclick="claimItem('${esc(item.name)}')">
            ${item.type === "found" ? "This is mine" : "I found this"}
          </button>
        </article>`
      )
      .join("");
  }

  window.claimItem = (itemName) => {
    const user = localStorage.getItem("foundit_user");
    if (!user) {
      alert("Please log in first to claim or report a match.");
      window.location.href = "login.html";
      return;
    }
    const note = prompt(`Send a verification message to the reporter of "${itemName}":`);
    if (note && note.trim()) {
      alert(`Claim request sent from ${user}!`);
    }
  };

  async function loadFromSupabase() {
    itemsGrid.innerHTML = `<div class="empty-box">Loading items...</div>`;

    const { data, error } = await supabaseClient
      .from("items")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      itemsGrid.innerHTML = `<div class="empty-box">Error loading items: ${esc(error.message)}</div>`;
      return;
    }

    allItems = data || [];
    renderItems();
  }

  [nameInput, categorySelect, locationSelect, statusSelect].forEach((el) => {
    el?.addEventListener("input", renderItems);
    el?.addEventListener("change", renderItems);
  });

  clearBtn?.addEventListener("click", () => {
    if (nameInput) nameInput.value = "";
    if (categorySelect) categorySelect.value = "";
    if (locationSelect) locationSelect.value = "";
    if (statusSelect) statusSelect.value = "all";
    renderItems();
  });

  loadFromSupabase();
}