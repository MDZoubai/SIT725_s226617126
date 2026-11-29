// Client-side controller communicating with the Express and MongoDB REST API.
// All persistence, validation, password hashing, filtering, and statistics occur on the server.

// Track the currently selected category filter so reloads preserve the active view.
let activeCategory = "All";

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
 * Performs a JSON API request using the Fetch API and throws a descriptive error on failure.
 * @param {string} url - Relative API endpoint path.
 * @param {RequestInit} [options] - Optional fetch configuration.
 * @returns {Promise<object>} Parsed JSON response payload.
 */
const requestJson = async (url, options = {}) => {
  const response = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.message || "Request failed. Please try again.");
  }

  return payload;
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
              class="material-icons right add-skill-trigger"
              title="Add a new skill"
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
 * Deletes a skill from MongoDB via `DELETE /api/skills/:id` and refreshes the displayed list.
 * @param {string} skillId - MongoDB ObjectId of the skill to remove.
 */
const handleDeleteSkill = async (skillId) => {
  try {
    await requestJson(`/api/skills/${encodeURIComponent(skillId)}`, {
      method: "DELETE",
    });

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
  $("#userRegistrationForm").on("submit", handleUserRegistrationSubmit);

  // Use delegated event handlers for dynamically rendered skill cards and supporter rows.
  $(document).on("click", ".add-skill-trigger", () => {
    $("#addSkillModal").modal("open");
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

  // Load both skills and supporters from MongoDB in parallel on initial page load.
  loadSkills("All");
  loadUsers();
});
