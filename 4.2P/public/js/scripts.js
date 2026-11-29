// Client-side controller communicating with the Express and MongoDB REST API.
// All persistence, validation, password hashing, filtering, and statistics occur on the server.

// Track the currently selected category filter so reloads preserve the active view.
let activeCategory = "All";

// Hold the skill currently loaded inside the Larger View / Edit Details modal.
let activeDetailSkill = null;

// Keep an in-memory rolling log of recent MongoDB API interactions for on-page transparency.
const MAX_ACTIVITY_ENTRIES = 15;
const activityHistory = [];

/**
 * Escapes HTML special characters to prevent cross-site scripting (XSS) when rendering text.
 * @param {string|number} value - Untrusted text to sanitise before insertion into HTML.
 * @returns {string} HTML-escaped string.
 */
const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/**
 * Returns a redacted clone of an outbound request payload so passwords are never displayed in the UI log.
 * @param {string|null} rawBody - Serialised JSON request body, if any.
 * @returns {object|null} Parsed and redacted request payload.
 */
const parseAndSanitiseRequestBody = (rawBody) => {
  if (!rawBody) {
    return null;
  }

  try {
    const parsed = JSON.parse(rawBody);
    if (parsed && typeof parsed === "object" && "password" in parsed) {
      return {
        ...parsed,
        password: "[REDACTED — salted & hashed server-side]",
      };
    }
    return parsed;
  } catch (_) {
    return { raw: String(rawBody) };
  }
};

/**
 * Formats an arbitrary data object or array into indented, HTML-escaped JSON for display in the monitor.
 * @param {*} data - Payload sent to or fetched from the Express API.
 * @returns {string} Escaped JSON string.
 */
const formatPayloadPreview = (data) => {
  if (data === null || data === undefined) {
    return "None";
  }

  return escapeHtml(JSON.stringify(data, null, 2));
};

/**
 * Renders the rolling list of MongoDB and Express route interactions inside `#db-activity-log`.
 */
const renderActivityLog = () => {
  const $logContainer = $("#db-activity-log");
  $logContainer.empty();

  if (activityHistory.length === 0) {
    $logContainer.html(
      '<p class="grey-text">Activity log cleared. Perform any action to see live MongoDB routes and payloads.</p>'
    );
    $("#db-latest-status").text("Activity log cleared. Ready for next MongoDB action.");
    return;
  }

  // Update the highlighted banner with the most recent database action.
  const latest = activityHistory[0];
  $("#db-latest-status").html(
    `<strong>Latest Action:</strong> <span class="http-method-pill method-${escapeHtml(
      latest.method.toLowerCase()
    )}">${escapeHtml(latest.method)}</span> <code>${escapeHtml(
      latest.route
    )}</code> &rarr; <strong>${escapeHtml(latest.operation)}</strong> on <code>${escapeHtml(
      latest.target
    )}</code> (${escapeHtml(latest.status)} &middot; ${escapeHtml(latest.durationMs)} ms) &mdash; ${escapeHtml(
      latest.summary
    )}`
  );

  // Render every recorded entry cleanly, keeping the newest entry expanded by default for clarity.
  const entriesMarkup = activityHistory
    .map((entry, index) => {
      const statusClass = entry.ok ? "status-ok" : "status-error";
      const openAttribute = index === 0 ? " open" : "";

      return `
        <article class="activity-entry ${entry.ok ? "entry-success" : "entry-failure"}">
          <div class="activity-entry-top">
            <div class="activity-route-line">
              <span class="http-method-pill method-${escapeHtml(
                entry.method.toLowerCase()
              )}">${escapeHtml(entry.method)}</span>
              <code class="activity-route">${escapeHtml(entry.route)}</code>
              <span class="activity-status-pill ${statusClass}">HTTP ${escapeHtml(
                entry.status
              )}</span>
              <span class="activity-duration">${escapeHtml(entry.durationMs)} ms</span>
            </div>
            <span class="activity-time grey-text">${escapeHtml(entry.timestamp)}</span>
          </div>
          <p class="activity-description">
            <strong>MongoDB:</strong> <code>${escapeHtml(
              entry.target
            )}</code> &middot; <code>${escapeHtml(entry.operation)}</code> &mdash; ${escapeHtml(
              entry.summary
            )}
          </p>
          <details class="activity-payloads"${openAttribute}>
            <summary>Inspect Data Sent &amp; Data Fetched</summary>
            <div class="payload-grid">
              <div class="payload-box">
                <span class="payload-label">Data Sent (Request Body)</span>
                <pre class="payload-json">${formatPayloadPreview(entry.sentData)}</pre>
              </div>
              <div class="payload-box">
                <span class="payload-label">Data Fetched / Returned (Response)</span>
                <pre class="payload-json">${formatPayloadPreview(entry.receivedData)}</pre>
              </div>
            </div>
          </details>
        </article>
      `;
    })
    .join("");

  $logContainer.html(entriesMarkup);
};

/**
 * Appends a new MongoDB / API trace entry to the top of the on-page activity monitor.
 * @param {object} entry - Captured request, route, Mongoose operation, and payload details.
 */
const recordDatabaseActivity = (entry) => {
  activityHistory.unshift(entry);
  if (activityHistory.length > MAX_ACTIVITY_ENTRIES) {
    activityHistory.pop();
  }
  renderActivityLog();
};

/**
 * Performs a JSON API request using the Fetch API, logs full MongoDB route and payload details
 * to the on-page monitor, and throws a descriptive error on failure.
 * @param {string} url - Relative API endpoint path.
 * @param {RequestInit} [options] - Optional fetch configuration.
 * @returns {Promise<object>} Parsed JSON response payload.
 */
const requestJson = async (url, options = {}) => {
  const method = (options.method || "GET").toUpperCase();
  const sentData = parseAndSanitiseRequestBody(options.body);
  const startTime = performance.now();

  // Immediately inform the user that a server / MongoDB request is in flight.
  $("#db-latest-status").html(
    `<strong>In Progress:</strong> Sending <span class="http-method-pill method-${escapeHtml(
      method.toLowerCase()
    )}">${escapeHtml(method)}</span> <code>${escapeHtml(url)}</code> to Express &amp; MongoDB...`
  );

  let response;
  try {
    response = await fetch(url, {
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
      ...options,
    });
  } catch (networkError) {
    const durationMs = Math.round(performance.now() - startTime);
    recordDatabaseActivity({
      method,
      route: url,
      status: "NETWORK ERROR",
      ok: false,
      durationMs,
      timestamp: new Date().toLocaleTimeString("en-AU"),
      target: "abodiSkillsDB",
      operation: "Fetch failed",
      summary: "Unable to reach the Express server.",
      sentData,
      receivedData: { error: networkError.message },
    });
    throw new Error("Unable to reach the Express server.");
  }

  const durationMs = Math.round(performance.now() - startTime);
  const payload = await response.json().catch(() => ({}));
  const dbInfo = payload.dbActivity || {};
  const target =
    dbInfo.database && dbInfo.collection
      ? `${dbInfo.database}.${dbInfo.collection}`
      : "abodiSkillsDB";

  recordDatabaseActivity({
    method,
    route: url,
    status: response.status,
    ok: response.ok,
    durationMs,
    timestamp: new Date().toLocaleTimeString("en-AU"),
    target,
    operation: dbInfo.operation || `${method} ${url}`,
    summary: dbInfo.detail || payload.message || "Request processed.",
    sentData,
    receivedData: response.ok
      ? payload.data !== undefined
        ? payload.data
        : payload
      : { statusCode: response.status, message: payload.message || "Request failed." },
  });

  if (!response.ok) {
    throw new Error(payload.message || "Request failed. Please try again.");
  }

  return payload;
};

/**
 * Checks `/api/health` on load so the MongoDB connection badge reflects live database status.
 */
const checkDatabaseHealth = async () => {
  const $badge = $("#db-connection-badge");
  try {
    const response = await requestJson("/api/health");
    const dbName = response.data && response.data.databaseName
      ? response.data.databaseName
      : "abodiSkillsDB";
    $badge
      .removeClass("status-pending status-disconnected")
      .addClass("status-connected")
      .text(`MongoDB Connected (${dbName})`);
  } catch (_) {
    $badge
      .removeClass("status-pending status-connected")
      .addClass("status-disconnected")
      .text("MongoDB Disconnected");
  }
};

/**
 * Updates the summary statistics bar using figures calculated by the server.
 * @param {{ totalSkills?: number, masteredCount?: number, averageAgeMonths?: number }} stats
 */
const renderStatistics = (stats = {}) => {
  $("#stat-total-skills").text(stats.totalSkills ?? 0);
  $("#stat-mastered-skills").text(stats.masteredCount ?? 0);
  $("#stat-average-age").text(`${stats.averageAgeMonths ?? 0} months`);
};

/**
 * Builds the HTML markup for a single persisted skill card.
 * @param {object} skill - Skill document returned from MongoDB.
 * @returns {string} Sanitised HTML string for the card column.
 */
const buildSkillCardMarkup = (skill) => {
  const safeId = escapeHtml(skill._id);
  const safeName = escapeHtml(skill.skillName);
  const safeCategory = escapeHtml(skill.category);
  const safeProficiency = escapeHtml(skill.proficiencyLevel);
  const safeAge = escapeHtml(skill.ageAchievedMonths);
  const safePhoto = escapeHtml(skill.photoPath);
  const safeSummary = escapeHtml(skill.summary);

  return `
    <div class="col s12 m6 l4 center-align">
      <div class="card medium skill-card" data-skill-id="${safeId}">
        <div class="card-image waves-effect waves-block waves-light">
          <img class="activator" src="${safePhoto}" alt="Abodi demonstrating ${safeName}" />
        </div>
        <div class="card-content left-align">
          <span class="card-title grey-text text-darken-4">
            ${safeName}
            <i
              class="material-icons right skill-options-trigger"
              data-id="${safeId}"
              title="View larger or edit skill"
            >more_vert</i>
          </span>
          <div class="skill-badges">
            <span class="skill-badge category-badge">${safeCategory}</span>
            <span class="skill-badge proficiency-badge">${safeProficiency}</span>
          </div>
          <p class="skill-meta">
            Achieved at <strong>${safeAge} months</strong> &middot;
            <a href="#!" class="activator">Read details</a>
          </p>
        </div>
        <div class="card-reveal left-align">
          <span class="card-title grey-text text-darken-4">
            ${safeName}
            <i class="material-icons right">close</i>
          </span>
          <p class="card-text">${safeSummary}</p>
          <p class="grey-text text-darken-1 skill-reveal-meta">
            Category: ${safeCategory} | Proficiency: ${safeProficiency} | Age: ${safeAge} months
          </p>
          <button
            type="button"
            class="btn-small red lighten-1 waves-effect waves-light delete-skill-btn"
            data-id="${safeId}"
          >
            <i class="material-icons left">delete</i>Remove Skill
          </button>
        </div>
      </div>
    </div>
  `;
};

/**
 * Renders the list of skill cards inside `#card-section`, or shows a helpful empty state.
 * @param {Array<object>} skills - Skill documents retrieved from `/api/skills`.
 */
const renderSkillCards = (skills) => {
  const $cardSection = $("#card-section");
  $cardSection.empty();

  if (!skills || skills.length === 0) {
    $cardSection.html(`
      <div class="col s12 center-align">
        <div class="card-panel white black-text">
          <p>No skills found for this category yet. Click <strong>Add New Skill</strong> to record one in MongoDB.</p>
        </div>
      </div>
    `);
    return;
  }

  // Concatenate all cards before appending once to minimise DOM reflows.
  const cardsMarkup = skills.map(buildSkillCardMarkup).join("");
  $cardSection.append(cardsMarkup);
};

/**
 * Fetches skills from the Express API (filtered on the server by category) and updates the UI.
 * @param {string} [category="All"] - Category name to filter by.
 */
const loadSkills = async (category = activeCategory) => {
  activeCategory = category;

  const query =
    category && category !== "All"
      ? `?category=${encodeURIComponent(category)}`
      : "";

  try {
    const response = await requestJson(`/api/skills${query}`);
    renderSkillCards(response.data);
    renderStatistics(response.meta ? response.meta.statistics : {});
  } catch (error) {
    M.toast({ html: escapeHtml(error.message) });
  }
};

/**
 * Collects values from the Add Skill modal, sends them to `POST /api/skills`, and refreshes the grid.
 * @param {Event} event - Form submission event.
 */
const handleAddSkillSubmit = async (event) => {
  event.preventDefault();

  const newSkillPayload = {
    skillName: $("#skill_name").val().trim(),
    category: $("#skill_category").val(),
    proficiencyLevel: $("#skill_proficiency").val(),
    ageAchievedMonths: $("#skill_age_months").val().trim(),
    photoPath: $("#skill_photo").val().trim(),
    summary: $("#skill_summary").val().trim(),
  };

  try {
    await requestJson("/api/skills", {
      method: "POST",
      body: JSON.stringify(newSkillPayload),
    });

    // Reset the form cleanly and close the modal once MongoDB confirms persistence.
    $("#addSkillForm")[0].reset();
    $("#skill_photo").val("images/livedemo.jpeg");
    $("select").formSelect({ dropdownOptions: { container: document.body } });
    M.updateTextFields();
    $("#addSkillModal").modal("close");

    M.toast({ html: "Skill saved to MongoDB." });
    await loadSkills(activeCategory);
  } catch (error) {
    M.toast({ html: escapeHtml(error.message) });
  }
};

/**
 * Populates both the Larger View pane and the Edit Details form with a skill document from MongoDB.
 * @param {object} skill - Skill record returned by the server.
 */
const populateSkillDetailModal = (skill) => {
  activeDetailSkill = skill;

  // Populate the large-format preview pane using safe DOM setters (.text and .attr).
  $("#detail-modal-heading").text(skill.skillName);
  $("#detail-photo")
    .attr("src", skill.photoPath)
    .attr("alt", `Abodi demonstrating ${skill.skillName}`);
  $("#detail-category").text(skill.category);
  $("#detail-proficiency").text(skill.proficiencyLevel);
  $("#detail-age").text(`Achieved at ${skill.ageAchievedMonths} months`);
  $("#detail-summary").text(skill.summary);

  const createdLabel = skill.createdAt
    ? new Date(skill.createdAt).toLocaleString("en-AU")
    : "Unknown";
  const updatedLabel = skill.updatedAt
    ? new Date(skill.updatedAt).toLocaleString("en-AU")
    : createdLabel;
  $("#detail-timestamps").text(
    `Added: ${createdLabel} | Last updated: ${updatedLabel}`
  );

  // Pre-fill the edit form inputs with the latest persisted values.
  $("#edit_skill_id").val(skill._id);
  $("#edit_skill_name").val(skill.skillName);
  $("#edit_skill_age_months").val(skill.ageAchievedMonths);
  $("#edit_skill_category").val(skill.category);
  $("#edit_skill_proficiency").val(skill.proficiencyLevel);
  $("#edit_skill_photo").val(skill.photoPath);
  $("#edit_skill_summary").val(skill.summary);

  // Store the active skill ID on the modal's Remove Skill button.
  $("#detailDeleteSkillBtn").data("id", skill._id);

  // Re-initialise Materialize selects and labels so pre-filled values display cleanly.
  $("#edit_skill_category, #edit_skill_proficiency").formSelect({
    dropdownOptions: { container: document.body },
  });
  M.updateTextFields();
};

/**
 * Toggles the Skill Detail modal between Larger View mode and Edit Details mode.
 * @param {"view"|"edit"} mode - Desired active pane inside `#skillDetailModal`.
 */
const setSkillDetailModalMode = (mode) => {
  const isEditMode = mode === "edit";

  $("#skill-view-pane").toggleClass("hidden-pane", isEditMode);
  $("#skill-edit-pane").toggleClass("hidden-pane", !isEditMode);
  $("#switchToViewModeBtn").toggleClass("active-mode", !isEditMode);
  $("#switchToEditModeBtn").toggleClass("active-mode", isEditMode);

  if (isEditMode) {
    // Re-sync labels and resize the visible textarea to fit its current summary.
    M.updateTextFields();
    M.textareaAutoResize($("#edit_skill_summary"));
  }
};

/**
 * Fetches the latest skill document from `GET /api/skills/:id` and opens the Larger View / Edit modal.
 * @param {string} skillId - MongoDB ObjectId of the clicked skill card.
 */
const openSkillDetailModal = async (skillId) => {
  try {
    const response = await requestJson(
      `/api/skills/${encodeURIComponent(skillId)}`
    );
    populateSkillDetailModal(response.data);
    setSkillDetailModalMode("view");
    $("#skillDetailModal").modal("open");
  } catch (error) {
    M.toast({ html: escapeHtml(error.message) });
  }
};

/**
 * Submits modified skill details to `PUT /api/skills/:id`, updates MongoDB, and refreshes both modal and grid.
 * @param {Event} event - Form submission event.
 */
const handleEditSkillSubmit = async (event) => {
  event.preventDefault();

  const skillId = $("#edit_skill_id").val();
  if (!skillId) {
    M.toast({ html: "Unable to determine which skill to update." });
    return;
  }

  const updatedPayload = {
    skillName: $("#edit_skill_name").val().trim(),
    category: $("#edit_skill_category").val(),
    proficiencyLevel: $("#edit_skill_proficiency").val(),
    ageAchievedMonths: $("#edit_skill_age_months").val().trim(),
    photoPath: $("#edit_skill_photo").val().trim(),
    summary: $("#edit_skill_summary").val().trim(),
  };

  try {
    const response = await requestJson(
      `/api/skills/${encodeURIComponent(skillId)}`,
      {
        method: "PUT",
        body: JSON.stringify(updatedPayload),
      }
    );

    // Update the large-format preview immediately with the saved MongoDB document.
    populateSkillDetailModal(response.data);
    setSkillDetailModalMode("view");
    M.toast({ html: "Skill updated in MongoDB." });

    // Reload the background cards and server-computed statistics.
    await loadSkills(activeCategory);
  } catch (error) {
    M.toast({ html: escapeHtml(error.message) });
  }
};

/**
 * Deletes a skill from MongoDB via `DELETE /api/skills/:id` and refreshes the displayed list.
 * @param {string} skillId - MongoDB ObjectId of the skill to remove.
 * @param {boolean} [closeDetailModal=false] - Whether to close `#skillDetailModal` after deletion.
 */
const handleDeleteSkill = async (skillId, closeDetailModal = false) => {
  try {
    await requestJson(`/api/skills/${encodeURIComponent(skillId)}`, {
      method: "DELETE",
    });

    if (closeDetailModal) {
      activeDetailSkill = null;
      $("#skillDetailModal").modal("close");
    }

    M.toast({ html: "Skill removed from MongoDB." });
    await loadSkills(activeCategory);
  } catch (error) {
    M.toast({ html: escapeHtml(error.message) });
  }
};

/**
 * Renders persisted supporters inside `#users-output` without ever displaying passwords.
 * @param {Array<object>} users - Supporter records retrieved from `/api/users`.
 */
const renderUsers = (users) => {
  const $usersOutput = $("#users-output");
  $usersOutput.empty();

  if (!users || users.length === 0) {
    $usersOutput.html(
      '<p class="grey-text">No supporters registered yet. Click <strong>Register Supporter</strong> to add one to MongoDB.</p>'
    );
    return;
  }

  const listItems = users
    .map((user) => {
      const safeId = escapeHtml(user._id);
      const safeFullName = escapeHtml(`${user.firstName} ${user.lastName}`);
      const safeEmail = escapeHtml(user.email);
      const safeFavourite = escapeHtml(user.favouriteSkill || "Driving");
      const joinedDate = user.createdAt
        ? new Date(user.createdAt).toLocaleDateString("en-AU")
        : "";

      return `
        <li class="collection-item supporter-item">
          <div>
            <strong>${safeFullName}</strong> (${safeEmail})
            <br />
            <span class="grey-text text-darken-1">
              Favourite skill: ${safeFavourite}${joinedDate ? ` &middot; Joined ${escapeHtml(joinedDate)}` : ""}
            </span>
          </div>
          <button
            type="button"
            class="btn-flat red-text delete-user-btn"
            data-id="${safeId}"
            title="Remove supporter"
          >
            <i class="material-icons">delete_outline</i>
          </button>
        </li>
      `;
    })
    .join("");

  $usersOutput.html(`<ul class="collection">${listItems}</ul>`);
};

/**
 * Retrieves all persisted supporters from `GET /api/users` and updates the supporter panel.
 */
const loadUsers = async () => {
  try {
    const response = await requestJson("/api/users");
    renderUsers(response.data);
  } catch (error) {
    $("#users-output").html(
      `<p class="red-text">${escapeHtml(error.message)}</p>`
    );
  }
};

/**
 * Submits supporter registration data to `POST /api/users` so validation and hashing occur on the server.
 * @param {Event} event - Form submission event.
 */
const handleUserRegistrationSubmit = async (event) => {
  event.preventDefault();

  const userPayload = {
    firstName: $("#first_name").val().trim(),
    lastName: $("#last_name").val().trim(),
    email: $("#email").val().trim(),
    password: $("#password").val(),
    favouriteSkill: $("#favourite_skill").val().trim(),
  };

  try {
    await requestJson("/api/users", {
      method: "POST",
      body: JSON.stringify(userPayload),
    });

    $("#userRegistrationForm")[0].reset();
    $("#favourite_skill").val("Driving");
    M.updateTextFields();
    $("#userModal").modal("close");

    M.toast({ html: "Supporter registered and saved to MongoDB." });
    await loadUsers();
  } catch (error) {
    M.toast({ html: escapeHtml(error.message) });
  }
};

/**
 * Deletes a supporter record via `DELETE /api/users/:id` and reloads the supporter list.
 * @param {string} userId - MongoDB ObjectId of the supporter to remove.
 */
const handleDeleteUser = async (userId) => {
  try {
    await requestJson(`/api/users/${encodeURIComponent(userId)}`, {
      method: "DELETE",
    });

    M.toast({ html: "Supporter removed from MongoDB." });
    await loadUsers();
  } catch (error) {
    M.toast({ html: escapeHtml(error.message) });
  }
};

// Initialise Materialize UI components, wire up event listeners, and fetch persisted MongoDB data on page load.
$(document).ready(() => {
  $(".materialboxed").materialbox();
  $(".modal").modal();
  // Render Materialize select dropdowns inside document.body so modal scrolling never clips them.
  $("select").formSelect({ dropdownOptions: { container: document.body } });

  // Bind form submission handlers cleanly to prevent full-page reloads.
  $("#addSkillForm").on("submit", handleAddSkillSubmit);
  $("#editSkillForm").on("submit", handleEditSkillSubmit);
  $("#userRegistrationForm").on("submit", handleUserRegistrationSubmit);

  // Bind mode-switching and cancel controls inside the Larger View / Edit Details modal.
  $("#switchToViewModeBtn").on("click", () => setSkillDetailModalMode("view"));
  $("#switchToEditModeBtn").on("click", () => {
    if (activeDetailSkill) {
      populateSkillDetailModal(activeDetailSkill);
    }
    setSkillDetailModalMode("edit");
  });
  $("#cancelEditSkillBtn").on("click", () => {
    if (activeDetailSkill) {
      populateSkillDetailModal(activeDetailSkill);
    }
    setSkillDetailModalMode("view");
  });
  $("#detailDeleteSkillBtn").on("click", function () {
    const skillId = $(this).data("id");
    if (skillId) {
      handleDeleteSkill(skillId, true);
    }
  });

  // Use delegated event handlers for dynamically rendered skill cards and supporter rows.
  $(document).on("click", ".skill-options-trigger", function (event) {
    event.stopPropagation();
    const skillId = $(this).data("id");
    if (skillId) {
      openSkillDetailModal(skillId);
    }
  });

  $(document).on("click", ".delete-skill-btn", function () {
    const skillId = $(this).data("id");
    handleDeleteSkill(skillId);
  });

  $(document).on("click", ".delete-user-btn", function () {
    const userId = $(this).data("id");
    handleDeleteUser(userId);
  });

  // Wire up category filter buttons to query the server with the selected category.
  $("#category-filters").on("click", ".filter-btn", function () {
    const selectedCategory = $(this).data("category");
    $(".filter-btn").removeClass("active-filter");
    $(this).addClass("active-filter");
    loadSkills(selectedCategory);
  });

  // Clear the on-page MongoDB activity monitor when requested by the user.
  $("#clearActivityLogBtn").on("click", () => {
    activityHistory.length = 0;
    renderActivityLog();
  });

  // Check MongoDB health and load both skills and supporters on initial page load.
  checkDatabaseHealth();
  loadSkills("All");
  loadUsers();
});
