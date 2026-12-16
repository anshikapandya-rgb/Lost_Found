const SUPABASE_URL = "https://wugtvsorjxlowqexclki.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_w_nFDLMOZJT_rxGZrVUGmQ_grawt7g1";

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

/* ---------- 2. Guard & Submit Report to Supabase (report.html) ---------- */
const reportForm = document.getElementById("report-form");
if (reportForm) {
  // Redirect immediately if visitor is not signed in
  (async () => {
    const { data: { user } } = await supabaseClient.auth.getUser();
    if (!user) {
      alert("Please log in with your @avantika.edu.in account to report an item.");
      window.location.href = "login.html";
    }
  })();

  reportForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const { data: { user } } = await supabaseClient.auth.getUser();
    if (!user) {
      alert("Your session expired. Please log in again.");
      window.location.href = "login.html";
      return;
    }

    const newItem = {
      type: document.getElementById("report-type").value,
      name: document.getElementById("item-name").value.trim(),
      category: document.getElementById("item-category").value,
      location: document.getElementById("item-location").value,
      description: document.getElementById("item-desc").value.trim(),
      user_id: user.id,
      reporter_email: user.email
    };

    const { error } = await supabaseClient.from("items").insert([newItem]);

    if (error) {
      alert("Could not submit report: " + error.message);
      return;
    }

    alert("Report submitted!");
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
          <button type="button" class="btn-dark" onclick="claimItem(${item.id}, '${esc(item.user_id || "")}', '${esc(item.name)}')">
            ${item.type === "found" ? "This is mine" : "I found this"}
          </button>
        </article>`
      )
      .join("");
  }

  window.claimItem = async (itemId, ownerId, itemName) => {
    const { data: { user } } = await supabaseClient.auth.getUser();
    if (!user) {
      alert("Please log in first to claim or report a match.");
      window.location.href = "login.html";
      return;
    }
    if (!ownerId) {
  alert("This older test item has no registered owner. Please test on a newly reported item.");
  return;
}

    if (ownerId && user.id === ownerId) {
      alert("You cannot send a claim request on your own post.");
      return;
    }

    const note = prompt(`Send a verification message to the reporter of "${itemName}" (include unique details):`);
    if (!note || !note.trim()) return;

    const { error } = await supabaseClient.from("claims").insert([{
      item_id: itemId,
      item_name: itemName,
      owner_id: ownerId,
      claimer_id: user.id,
      claimer_email: user.email,
      claimer_name: user.user_metadata?.full_name || user.email.split("@")[0],
      message: note.trim(),
      status: "Pending"
    }]);

    if (error) {
      alert("Could not send claim: " + error.message);
      return;
    }

    alert("Claim request sent! The reporter will review it.");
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
/* ---------- 4. Real Supabase Login & Sign Up (login.html) ---------- */
const authForm = document.getElementById("auth-form");
if (authForm) {
  const tabLogin = document.getElementById("tab-login");
  const tabSignup = document.getElementById("tab-signup");
  const nameField = document.getElementById("name-field");
  const authSubmit = document.getElementById("auth-submit");

  let mode = "login";

  function setMode(newMode) {
    mode = newMode;
    const isSignup = mode === "signup";
    tabLogin.classList.toggle("active", !isSignup);
    tabSignup.classList.toggle("active", isSignup);
    nameField.style.display = isSignup ? "block" : "none";
    authSubmit.textContent = isSignup ? "Sign Up" : "Login";
  }

  if (new URLSearchParams(window.location.search).get("tab") === "signup") {
    setMode("signup");
  }

  tabLogin.addEventListener("click", () => setMode("login"));
  tabSignup.addEventListener("click", () => setMode("signup"));

  authForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const email = document.getElementById("auth-email").value.trim();
    const password = document.getElementById("auth-password").value;
    const fullName = document.getElementById("auth-name").value.trim();
    if (!email.endsWith("@avantika.edu.in")) {
      alert("Only official @avantika.edu.in email addresses are allowed.");
      return;
    }
    if (mode === "signup") {
      // Creates a brand-new user in Supabase Auth
      const { error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName }
        }
      });

      if (error) {
        alert("Sign up failed: " + error.message);
        return;
      }

      alert("Account created! Welcome, " + (fullName || email));
      window.location.href = "browse.html";
    } else {
      // Checks email + password against real Supabase users
      const { error } = await supabaseClient.auth.signInWithPassword({
        email,
        password
      });

      if (error) {
        alert("Login failed: " + error.message);
        return;
      }

      alert("Logged in as " + email);
      window.location.href = "browse.html";
    }
  });
}
/* ---------- 5. Navbar Profile Badge + Unseen Claim Counter ---------- */
async function syncNavbarAuth() {
  const { data: { user } } = await supabaseClient.auth.getUser();
  const nav = document.querySelector("header nav");
  if (!nav) return;

  const loginLink = nav.querySelector('a[href="login.html"]');
  const signupLink = nav.querySelector('a[href="login.html?tab=signup"]');

  if (user) {
    const displayName = user.user_metadata?.full_name || user.email.split("@")[0];
    const lastSeenKey = `foundit_seen_claim_${user.id}`;
    const lastSeenId = Number(localStorage.getItem(lastSeenKey) || 0);

    // Fetch pending claims on this user's items to count only unseen ones
    const { data: pendingClaims } = await supabaseClient
      .from("claims")
      .select("id")
      .eq("owner_id", user.id)
      .eq("status", "Pending");

    const unseenCount = (pendingClaims || []).filter((c) => Number(c.id) > lastSeenId).length;
    const badge = unseenCount > 0 ? ` (${unseenCount} new)` : "";

    if (loginLink) {
      loginLink.textContent = `👤 ${displayName}${badge}`;
      loginLink.href = "profile.html";
      loginLink.title = "View your profile & claim requests";
      if (window.location.pathname.endsWith("profile.html")) {
        loginLink.classList.add("active");
      }
    }

    if (signupLink) {
      signupLink.textContent = "Log out";
      signupLink.href = "#";
      signupLink.addEventListener("click", async (e) => {
        e.preventDefault();
        await supabaseClient.auth.signOut();
        window.location.href = "index.html";
      });
    }
  }
}

syncNavbarAuth();

/* ---------- 6. User Profile & Claim Management (profile.html) ---------- */
const incomingClaimsGrid = document.getElementById("incoming-claims");
if (incomingClaimsGrid) {
  async function loadProfileDashboard() {
    const { data: { user } } = await supabaseClient.auth.getUser();
    if (!user) {
      window.location.href = "login.html";
      return;
    }

    document.getElementById("profile-name").textContent =
      user.user_metadata?.full_name || user.email.split("@")[0];
    document.getElementById("profile-email").textContent = user.email;

    // A. Load incoming claims on items this user owns
    const { data: incoming } = await supabaseClient
      .from("claims")
      .select("*")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false });

    // Mark all currently loaded incoming claims as seen so "(X new)" clears
    if (incoming && incoming.length > 0) {
      const maxId = Math.max(...incoming.map((c) => Number(c.id) || 0));
      const lastSeenKey = `foundit_seen_claim_${user.id}`;
      const prevMax = Number(localStorage.getItem(lastSeenKey) || 0);
      if (maxId > prevMax) {
        localStorage.setItem(lastSeenKey, String(maxId));
      }
    }

    // Refresh navbar badge immediately after marking seen
    await syncNavbarAuth();

    incomingClaimsGrid.innerHTML = !incoming || incoming.length === 0
      ? `<p style="color:#64748b;">No claim requests received yet.</p>`
      : incoming.map((c) => `
        <div class="dash-card">
          <span class="status-pill status-${esc(c.status)}">${esc(c.status)}</span>
          <h3 style="margin:0 0 6px;">${esc(c.item_name)}</h3>
          <p style="margin:0 0 6px; font-size:0.85rem; color:#475569;">
            From: <strong>${esc(c.claimer_name || "Student")}</strong> (${esc(c.claimer_email)})
          </p>
          <p style="margin:0 0 10px; font-size:0.92rem; background:#f8fafc; padding:10px; border-radius:6px;">
            "${esc(c.message)}"
          </p>
          ${c.status === "Pending" ? `
            <div class="action-row">
              <button class="btn-approve" onclick="updateClaimStatus(${c.id}, 'Approved')">Approve</button>
              <button class="btn-reject" onclick="updateClaimStatus(${c.id}, 'Rejected')">Reject</button>
            </div>
          ` : ""}
        </div>
      `).join("");

    // B. Load items posted by this user
    const myItemsGrid = document.getElementById("my-items");
    const { data: myItems } = await supabaseClient
      .from("items")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    myItemsGrid.innerHTML = !myItems || myItems.length === 0
      ? `<p style="color:#64748b;">You haven't reported any items yet.</p>`
      : myItems.map((item) => `
        <div class="dash-card">
          <span class="badge ${item.type === "found" ? "found" : "lost"}">${esc(item.type)}</span>
          <h3 style="margin:6px 0;">${esc(item.name)}</h3>
          <p style="margin:0 0 12px; font-size:0.85rem; color:#475569;">${esc(item.category)} • ${esc(item.location)}</p>
          <button class="btn-reject" onclick="deleteMyItem(${item.id})">Delete Post</button>
        </div>
      `).join("");

    // C. Load claims sent by this user
    const sentClaimsGrid = document.getElementById("sent-claims");
    const { data: sent } = await supabaseClient
      .from("claims")
      .select("*")
      .eq("claimer_id", user.id)
      .order("created_at", { ascending: false });

    sentClaimsGrid.innerHTML = !sent || sent.length === 0
      ? `<p style="color:#64748b;">You haven't sent any claim requests yet.</p>`
      : sent.map((c) => `
        <div class="dash-card">
          <span class="status-pill status-${esc(c.status)}">${esc(c.status)}</span>
          <h3 style="margin:0 0 6px;">${esc(c.item_name)}</h3>
          <p style="margin:0; font-size:0.9rem; color:#475569;">Your note: "${esc(c.message)}"</p>
        </div>
      `).join("");
  }

  window.updateClaimStatus = async (claimId, newStatus) => {
    const { error } = await supabaseClient
      .from("claims")
      .update({ status: newStatus })
      .eq("id", claimId);

    if (error) {
      alert("Error updating claim: " + error.message);
      return;
    }
    loadProfileDashboard();
  };

  window.deleteMyItem = async (itemId) => {
    if (!confirm("Delete this item post permanently?")) return;
    const { error } = await supabaseClient
      .from("items")
      .delete()
      .eq("id", itemId);

    if (error) {
      alert("Error deleting item: " + error.message);
      return;
    }
    loadProfileDashboard();
  };

  loadProfileDashboard();
}