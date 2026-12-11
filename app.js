const SUPABASE_URL = "YOUR_SUPABASE_PROJECT_URL";
const SUPABASE_ANON_KEY = "YOUR_SUPABASE_ANON_KEY";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Pre-select Lost or Found when arriving from Home buttons (?type=lost or ?type=found)
const typeSelect = document.getElementById("report-type");
if (typeSelect) {
    const typeParam = new URLSearchParams(window.location.search).get("type");
    if (typeParam === "lost" || typeParam === "found") {
        typeSelect.value = typeParam;
    }
}

// Handle Report Submission
const reportForm = document.getElementById("report-form");
if (reportForm) {
    reportForm.addEventListener("submit", async function (e) {
        e.preventDefault();

        const payload = {
            type: document.getElementById("report-type").value,
            name: document.getElementById("item-name").value.trim(),
            category: document.getElementById("item-category").value,
            location: document.getElementById("item-location").value,
            description: document.getElementById("item-desc").value.trim()
        };

        const { error } = await supabaseClient.from("items").insert([payload]);

        if (error) {
            alert("Error saving report: " + error.message);
            return;
        }

        window.location.href = "browse.html";
    });
}

// Browse Page: Fetch & Filter Items
const itemsGrid = document.getElementById("items-grid");
if (itemsGrid) {
    const nameInput = document.getElementById("filter-name");
    const categorySelect = document.getElementById("filter-category");
    const locationSelect = document.getElementById("filter-location");
    const statusSelect = document.getElementById("filter-status");
    const clearBtn = document.getElementById("clear-filters");
    const countText = document.getElementById("items-count");

    // Seed initial query from Home search bar (?q=...)
    const initialQ = new URLSearchParams(window.location.search).get("q") || "";
    if (initialQ && nameInput) {
        nameInput.value = initialQ;
    }

    let allItems = [];

    function renderFiltered() {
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
            itemsGrid.innerHTML = `<div class="empty-box">No items have been reported yet.</div>`;
            return;
        }

        itemsGrid.innerHTML = filtered
            .map(
                (item) => `
            <article class="item-card">
                <span class="badge ${item.type === "found" ? "found" : "lost"}">${item.type || "lost"}</span>
                <h3 style="margin: 0 0 6px;">${item.name}</h3>
                <p style="margin: 0 0 8px; font-size: 0.85rem; color: #475569;">
                    <strong>${item.category || "Other"}</strong> • ${item.location || "Campus"}
                </p>
                <p style="margin: 0 0 14px; font-size: 0.92rem;">${item.description || ""}</p>
                <button type="button" class="btn-dark" onclick="alert('Claim inquiry noted for: ${String(item.name).replace(/'/g, "")}')">Claim / Contact</button>
            </article>
        `
            )
            .join("");
    }

    async function fetchItems() {
        itemsGrid.innerHTML = `<div class="empty-box">Loading items...</div>`;
        const { data, error } = await supabaseClient
            .from("items")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) {
            itemsGrid.innerHTML = `<div class="empty-box">Error loading items: ${error.message}</div>`;
            return;
        }

        allItems = data || [];
        renderFiltered();
    }

    [nameInput, categorySelect, locationSelect, statusSelect].forEach((el) => {
        el?.addEventListener("input", renderFiltered);
        el?.addEventListener("change", renderFiltered);
    });

    clearBtn?.addEventListener("click", () => {
        if (nameInput) nameInput.value = "";
        if (categorySelect) categorySelect.value = "";
        if (locationSelect) locationSelect.value = "";
        if (statusSelect) statusSelect.value = "all";
        renderFiltered();
    });

    fetchItems();
}