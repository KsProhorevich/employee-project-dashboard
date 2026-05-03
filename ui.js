(function () {
    const $ = (id) => document.getElementById(id);

    const Y = () => App.currentYear;
    const M = () => App.currentMonth;

    let filterPopupCtx = null;
    let assignCtx = null;
    let assignReposition = null;
    let openDetailKind = null;

    window.renderDashboard = function renderDashboard() {
        updateToolbar();
        renderFilterChips();
        renderProjectsTable();
        renderEmployeesTable();
        updateProjectsTotals();
        syncSidebarView();
        refreshOpenDetailIfAny();
    };

    window.bootstrapUI = function bootstrapUI() {
        wireChrome();
        window.renderDashboard();
    };

    function esc(s) {
        return String(s ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function money(n) {
        const x = Number(n);
        if (!Number.isFinite(x)) return "$0.00";
        return `$${x.toFixed(2)}`;
    }

    function colorClass(amount) {
        if (!Number.isFinite(amount)) return "";
        return amount >= 0 ? "money-positive" : "money-negative";
    }

    function sortIcon(sortState, column) {
        if (sortState.key !== column) return "⇅";
        return sortState.dir === "asc" ? "↑" : "↓";
    }

    function sortWithState(list, sortState, getValue) {
        if (!sortState.key) return [...list];
        const dir = sortState.dir === "asc" ? 1 : -1;
        return [...list].sort((a, b) => {
            const va = getValue(a, sortState.key);
            const vb = getValue(b, sortState.key);
            if (typeof va === "number" && typeof vb === "number") return (va - vb) * dir;
            return String(va).localeCompare(String(vb), undefined, { sensitivity: "base" }) * dir;
        });
    }

    /** ---- Toolbar / sidebar ---- */

    function updateToolbar() {
        $("period-label").textContent = `${MONTH_NAMES[M()]} ${Y()}`;

        const addBtn = $("add-primary-btn");
        addBtn.textContent = App.currentView === "projects" ? "Add Project" : "Add Employee";
        addBtn.onclick = () =>
            App.currentView === "projects" ? openProjectPanel() : openEmployeePanel();

        $("view-projects").classList.toggle("is-hidden", App.currentView !== "projects");
        $("view-employees").classList.toggle("is-hidden", App.currentView !== "employees");

        $("tab-projects").classList.toggle("is-active", App.currentView === "projects");
        $("tab-employees").classList.toggle("is-active", App.currentView === "employees");
    }

    function syncSidebarView() {
        const mq = window.matchMedia("(max-width:900px)").matches;
        $("sidebar-backdrop").hidden = !(mq && !App.sidebarCollapsed);
        $("sidebar-open").hidden = !App.sidebarCollapsed;
    }

    function wireChrome() {
        $("sidebar-toggle").addEventListener("click", () => {
            App.sidebarCollapsed = !App.sidebarCollapsed;
            $("sidebar").classList.toggle("is-collapsed", App.sidebarCollapsed);
            $("sidebar-open").hidden = !App.sidebarCollapsed;
            $("sidebar-backdrop").hidden = true;
            syncSidebarView();
        });
        $("sidebar-open").addEventListener("click", () => {
            App.sidebarCollapsed = false;
            $("sidebar").classList.remove("is-collapsed");
            $("sidebar-open").hidden = true;
            syncSidebarView();
        });

        $("sidebar-backdrop").addEventListener("click", () => {
            App.sidebarCollapsed = true;
            $("sidebar").classList.add("is-collapsed");
            $("sidebar-backdrop").hidden = true;
            syncSidebarView();
        });

        $("tab-projects").addEventListener("click", () => {
            App.currentView = "projects";
            saveAndRefresh();
        });
        $("tab-employees").addEventListener("click", () => {
            App.currentView = "employees";
            saveAndRefresh();
        });

        $("seed-data-btn").addEventListener("click", openSeedModal);

        $("slide-overlay").addEventListener("click", closeSlidePanel);
        $("slide-panel-close").addEventListener("click", closeSlidePanel);

        window.addEventListener("resize", () => {
            if (assignCtx) positionAssignPopup(assignCtx.anchor);
            syncSidebarView();
        });
    }

    /** ---- Slide panels ---- */
    let slideBackdropClickLock = false;

    function openSlide(title, html) {
        $("slide-panel-title").textContent = title;
        $("slide-panel-body").innerHTML = html;
        $("slide-overlay").hidden = false;
        $("slide-panel").classList.add("is-open");
        $("slide-panel").setAttribute("aria-hidden", "false");
        requestAnimationFrame(() => {
            slideBackdropClickLock = true;
            setTimeout(() => (slideBackdropClickLock = false), 150);
        });
    }

    function closeSlidePanel() {
        if (slideBackdropClickLock) return;
        $("slide-panel").classList.remove("is-open");
        $("slide-panel").setAttribute("aria-hidden", "true");
        $("slide-overlay").hidden = true;
    }

    function openProjectPanel() {
        openSlide("New Project", projectFormTemplate());
        attachProjectForm();
    }

    function openEmployeePanel() {
        openSlide("New Employee", employeeFormTemplate());
        attachEmployeeForm();
    }

    function projectFormTemplate() {
        return `
          <div class="form-grid">
            <div class="form-field">
              <label for="pf-project-name">Project name</label>
              <input id="pf-project-name" autocomplete="off" />
              <div class="form-error" id="pf-err-projectName"></div>
            </div>
            <div class="form-field">
              <label for="pf-company">Company name</label>
              <input id="pf-company" autocomplete="off" />
              <div class="form-error" id="pf-err-companyName"></div>
            </div>
            <div class="form-field">
              <label for="pf-budget">Budget</label>
              <input id="pf-budget" type="text" inputmode="decimal" />
              <div class="form-error" id="pf-err-budget"></div>
            </div>
            <div class="form-field">
              <label for="pf-capacity">Employee capacity</label>
              <input id="pf-capacity" type="number" min="1" step="1" />
              <div class="form-error" id="pf-err-capacity"></div>
            </div>
          </div>
          <div class="form-actions">
            <button type="button" class="btn btn--secondary" id="pf-cancel">Cancel</button>
            <button type="button" class="btn btn--primary" id="pf-submit" disabled>Save Project</button>
          </div>
        `;
    }

    function employeeFormTemplate() {
        const opts = POSITIONS.map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join("");
        return `
          <div class="form-grid">
            <div class="form-field">
              <label for="ef-first">Name</label>
              <input id="ef-first" autocomplete="given-name" />
              <div class="form-error" id="ef-err-first"></div>
            </div>
            <div class="form-field">
              <label for="ef-last">Surname</label>
              <input id="ef-last" autocomplete="family-name" />
              <div class="form-error" id="ef-err-last"></div>
            </div>
            <div class="form-field">
              <label for="ef-dob">Date of birth</label>
              <input id="ef-dob" type="date" />
              <div class="form-error" id="ef-err-dob"></div>
            </div>
            <div class="form-field">
              <label for="ef-position">Position</label>
              <select id="ef-position">${opts}</select>
              <div class="form-error" id="ef-err-pos"></div>
            </div>
            <div class="form-field">
              <label for="ef-salary">Salary</label>
              <input id="ef-salary" type="text" inputmode="decimal" />
              <div class="form-error" id="ef-err-salary"></div>
            </div>
          </div>
          <div class="form-actions">
            <button type="button" class="btn btn--secondary" id="ef-cancel">Cancel</button>
            <button type="button" class="btn btn--primary" id="ef-submit" disabled>Save Employee</button>
          </div>
        `;
    }

    function attachProjectForm() {
        const submit = $("pf-submit");
        const run = () => {
            const data = {
                projectName: $("pf-project-name").value,
                companyName: $("pf-company").value,
                budget: $("pf-budget").value,
                capacity: $("pf-capacity").value,
            };
            const errors = validateProjectPayload(data);
            $("pf-err-projectName").textContent = errors.projectName || "";
            $("pf-err-companyName").textContent = errors.companyName || "";
            $("pf-err-budget").textContent = errors.budget || "";
            $("pf-err-capacity").textContent = errors.capacity || "";
            submit.disabled = Object.keys(errors).length > 0;
            return errors;
        };
        ["pf-project-name", "pf-company", "pf-budget", "pf-capacity"].forEach((id) => {
            $(id).addEventListener("input", run);
            $(id).addEventListener("blur", run);
        });
        $("pf-cancel").onclick = closeSlidePanel;
        submit.onclick = () => {
            const errs = run();
            if (Object.keys(errs).length) return;
            const res = addProject({
                projectName: $("pf-project-name").value.trim(),
                companyName: $("pf-company").value.trim(),
                budget: $("pf-budget").value.trim(),
                capacity: $("pf-capacity").value.trim(),
            });
            if (res.ok) closeSlidePanel();
        };
        run();
    }

    function attachEmployeeForm() {
        const submit = $("ef-submit");
        const run = () => {
            const data = {
                firstName: $("ef-first").value,
                lastName: $("ef-last").value,
                birthDate: $("ef-dob").value,
                position: $("ef-position").value,
                salary: $("ef-salary").value,
            };
            const errors = validateEmployeePayload(data);
            $("ef-err-first").textContent = errors.firstName || "";
            $("ef-err-last").textContent = errors.lastName || "";
            $("ef-err-dob").textContent = errors.birthDate || "";
            $("ef-err-pos").textContent = errors.position || "";
            $("ef-err-salary").textContent = errors.salary || "";
            submit.disabled = Object.keys(errors).length > 0;
            return errors;
        };
        ["ef-first", "ef-last", "ef-dob", "ef-position", "ef-salary"].forEach((id) => {
            $(id).addEventListener("input", run);
            $(id).addEventListener("change", run);
            $(id).addEventListener("blur", run);
        });
        $("ef-cancel").onclick = closeSlidePanel;
        submit.onclick = () => {
            const errs = run();
            if (Object.keys(errs).length) return;
            const res = addEmployee({
                firstName: $("ef-first").value.trim(),
                lastName: $("ef-last").value.trim(),
                birthDate: $("ef-dob").value,
                position: $("ef-position").value,
                salary: $("ef-salary").value.trim(),
            });
            if (res.ok) closeSlidePanel();
        };
        run();
    }

    /** ---- Filter popup ---- */

    function closeFilterPopup() {
        filterPopupCtx = null;
        $("filter-popup-backdrop").hidden = true;
        $("filter-popup").hidden = true;
        $("filter-popup").innerHTML = "";
    }

    function openFilterPopup(cfg) {
        closeFilterPopup();
        filterPopupCtx = cfg;

        $("filter-popup-backdrop").hidden = false;
        const pop = $("filter-popup");
        pop.hidden = false;

        const anchor = cfg.anchor;
        const r = anchor.getBoundingClientRect();
        pop.style.left = `${Math.min(window.innerWidth - 240, Math.max(8, r.left))}px`;
        pop.style.top = `${Math.min(window.innerHeight - 160, Math.max(8, r.bottom + 4))}px`;

        let body = "";
        if (cfg.type === "position") {
            const opts =
                `<option value="">Any</option>` +
                POSITIONS.map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join("");
            body = `
              <div style="font-size:12px;color:var(--muted);">Position filter</div>
              <select id="fp-val">${opts}</select>
              <div class="filter-popup__actions">
                <button type="button" class="btn btn--ghost btn--sm" id="fp-cancel">Cancel</button>
              </div>
            `;
        } else {
            body = `
              <div style="font-size:12px;color:var(--muted);">${esc(cfg.label)}</div>
              <input id="fp-val" autocomplete="off" />
              <div class="filter-popup__actions">
                <button type="button" class="btn btn--ghost btn--sm" id="fp-cancel">Cancel</button>
                <button type="button" class="btn btn--primary btn--sm" id="fp-apply">Apply</button>
              </div>
            `;
        }
        pop.innerHTML = body;

        const valEl = $("fp-val");
        if (cfg.type === "text") valEl.value = cfg.initial || "";
        else valEl.value = cfg.initial || "";

        $("fp-cancel").onclick = closeFilterPopup;
        const apply = () => {
            const v = valEl.value;
            cfg.onApply(cfg.type === "position" ? v : v);
            closeFilterPopup();
            saveAndRefresh();
        };
        if (cfg.type === "position") {
            valEl.addEventListener("change", apply);
        } else {
            $("fp-apply").onclick = apply;
            valEl.addEventListener("keydown", (ev) => {
                if (ev.key === "Enter") apply();
            });
        }

        $("filter-popup-backdrop").onclick = closeFilterPopup;
    }

    /** ---- Center modal ---- */

    function showCenterModal(html) {
        $("modal-backdrop").hidden = false;
        const m = $("modal-center");
        m.hidden = false;
        m.innerHTML = html;
        const api = {};
        api.close = () => {
            $("modal-backdrop").hidden = true;
            m.hidden = true;
            m.innerHTML = "";
            $("modal-backdrop").onclick = null;
            m.onclick = null;
            openDetailKind = null;
            centerApi = null;
        };
        $("modal-backdrop").onclick = () => api.close();
        m.onclick = (ev) => ev.stopPropagation();
        centerApi = api;
        return api;
    }

    function showFrontModal(html) {
        $("modal-front-backdrop").hidden = false;
        const m = $("modal-front");
        m.hidden = false;
        m.innerHTML = html;
        const api = {};
        api.close = () => {
            $("modal-front-backdrop").hidden = true;
            m.hidden = true;
            m.innerHTML = "";
            $("modal-front-backdrop").onclick = null;
            m.onclick = null;
        };
        $("modal-front-backdrop").onclick = () => api.close();
        m.onclick = (ev) => ev.stopPropagation();
        return api;
    }

    function attachFrontClose(api) {
        $("modal-front").querySelector("[data-mclose]")?.addEventListener("click", () => api.close());
    }

    /** ---- Projects table ---- */

    function projectMatchesFilters(p) {
        const f = App.projectFilters;
        if (f.companyName && !p.companyName.toLowerCase().includes(f.companyName.toLowerCase()))
            return false;
        if (f.projectName && !p.projectName.toLowerCase().includes(f.projectName.toLowerCase()))
            return false;
        return true;
    }

    function renderProjectsTable() {
        const data = getCurrentMonthData();
        const thead = document.querySelector("#projects-table thead");
        const tbody = document.querySelector("#projects-table tbody");

        thead.innerHTML = `
          <tr>
            <th>${thSort("projects", "companyName", "Company Name")} ${thFilter("projects", "companyName")}</th>
            <th>${thSort("projects", "projectName", "Project Name")} ${thFilter("projects", "projectName")}</th>
            <th>${thSort("projects", "budget", "Budget")}</th>
            <th>${thSort("projects", "employeeCapacity", "Employee Capacity")}</th>
            <th>Employees</th>
            <th>${thSort("projects", "estimatedIncome", "Estimated Income")}</th>
            <th>Actions</th>
          </tr>
        `;

        wireHeaderInteractions(thead, "projects");

        let rows = data.projects.filter(projectMatchesFilters);
        rows = sortWithState(rows, App.projectSort, (proj, key) => {
            const fin = projectFinancials(Y(), M(), data.employees, proj);
            const used = fin.usedEffectiveCapacity;
            if (key === "companyName") return proj.companyName;
            if (key === "projectName") return proj.projectName;
            if (key === "budget") return proj.budget || 0;
            if (key === "employeeCapacity") return used;
            if (key === "estimatedIncome") return fin.estimatedIncome || 0;
            return "";
        });

        tbody.innerHTML = rows
            .map((proj) => {
                const fin = projectFinancials(Y(), M(), data.employees, proj);
                const usedEff = fin.usedEffectiveCapacity;
                const cap = proj.capacity || 0;
                const cnt = assignmentsForProject(data.employees, proj.id).length;
                const income = fin.estimatedIncome;
                const over = usedEff > cap + 1e-6;
                const capCls = over ? "capacity-over" : "";
                return `
            <tr data-project-row="${esc(proj.id)}">
              <td>${esc(proj.companyName)}</td>
              <td>${esc(proj.projectName)}</td>
              <td>${money(proj.budget)}</td>
              <td class="${capCls}">${usedEff.toFixed(2)}/${cap}</td>
              <td>
                <button type="button" class="btn btn--ghost btn--sm btn-show-pe" data-project="${esc(proj.id)}">
                  Show Employees (${cnt})
                </button>
              </td>
              <td class="${colorClass(income)}">${money(income)}</td>
              <td>
                <button type="button" class="btn btn--danger btn--sm btn-del-proj" data-project="${esc(proj.id)}">Delete</button>
              </td>
            </tr>
          `;
            })
            .join("");

        tbody.querySelectorAll(".btn-show-pe").forEach((btn) => {
            btn.addEventListener("click", () => openProjectEmployeesModal(btn.dataset.project));
        });
        tbody.querySelectorAll(".btn-del-proj").forEach((btn) =>
            btn.addEventListener("click", () => confirmDeleteProject(btn.dataset.project))
        );
    }

    function updateProjectsTotals() {
        const data = getCurrentMonthData();
        const total = totalEstimatedIncomeAcrossProjects(Y(), M(), data.employees, data.projects);
        const el = $("projects-total-income");
        el.className = "total-income " + colorClass(total);
        el.textContent = `Total Estimated Income: ${money(total)}`;
    }

    /** ---- Employees table ---- */

    function employeeMatchesFilters(e) {
        const f = App.employeeFilters;
        if (f.firstName && !e.firstName.toLowerCase().includes(f.firstName.toLowerCase()))
            return false;
        if (f.lastName && !e.lastName.toLowerCase().includes(f.lastName.toLowerCase())) return false;
        if (f.position && e.position !== f.position) return false;
        if (f.projectText.trim()) {
            const names = (e.assignments || [])
                .map((a) => {
                    const p = getCurrentMonthData().projects.find((x) => x.id === a.projectId);
                    return p ? p.projectName : "";
                })
                .join(" ")
                .toLowerCase();
            if (!names.includes(f.projectText.toLowerCase())) return false;
        }
        return true;
    }

    function renderEmployeesTable() {
        const data = getCurrentMonthData();
        const thead = document.querySelector("#employees-table thead");
        const tbody = document.querySelector("#employees-table tbody");

        thead.innerHTML = `
          <tr>
            <th>${thSort("employees", "firstName", "Name")} ${thFilter("employees", "firstName")}</th>
            <th>${thSort("employees", "lastName", "Surname")} ${thFilter("employees", "lastName")}</th>
            <th>${thSort("employees", "age", "Age")}</th>
            <th>${thSort("employees", "position", "Position")} ${thFilter("employees", "position")}</th>
            <th>${thSort("employees", "salary", "Salary")}</th>
            <th>${thSort("employees", "estimatedPayment", "Estimated Payment")}</th>
            <th>Project ${thFilter("employees", "projectText")}</th>
            <th>${thSort("employees", "projectedIncome", "Projected Income")}</th>
            <th>Actions</th>
          </tr>
        `;
        wireHeaderInteractions(thead, "employees");

        let rows = data.employees.filter(employeeMatchesFilters);
        rows = sortWithState(rows, App.employeeSort, (emp, key) => {
            if (key === "firstName") return emp.firstName;
            if (key === "lastName") return emp.lastName;
            if (key === "age") return ageFromBirthDate(emp.birthDate, new Date());
            if (key === "position") return emp.position;
            if (key === "salary") return emp.salary || 0;
            if (key === "estimatedPayment") return employeeEstimatedPayment(Y(), M(), emp);
            if (key === "projectedIncome")
                return employeeProjectedIncome(Y(), M(), emp, data.employees, data.projects);
            return "";
        });

        tbody.innerHTML = rows
            .map((emp) => {
                const assigned = totalAssignedCapacity(emp);
                const assignCount = (emp.assignments || []).length;
                const estPay = employeeEstimatedPayment(Y(), M(), emp);
                const projInc = employeeProjectedIncome(Y(), M(), emp, data.employees, data.projects);
                const age = ageFromBirthDate(emp.birthDate, new Date());
                const canAssign = assigned < 1.5 - 1e-6;
                return `
            <tr data-emp-row="${esc(emp.id)}">
              <td>${esc(emp.firstName)}</td>
              <td>${esc(emp.lastName)}</td>
              <td>${Number.isFinite(age) ? age : "—"}</td>
              <td class="cell-pos" data-emp="${esc(emp.id)}">${positionCell(emp)}</td>
              <td class="cell-sal" data-emp="${esc(emp.id)}">${money(emp.salary)}</td>
              <td>${money(estPay)}</td>
              <td>
                <button type="button" class="btn btn--ghost btn--sm btn-show-asg" data-emp="${esc(emp.id)}">
                  Show Assignments (${assignCount}) ${assigned.toFixed(2)}/1.5
                </button>
              </td>
              <td class="${colorClass(projInc)}">${money(projInc)}</td>
              <td style="white-space:nowrap;">
                <button type="button" class="btn btn--secondary btn--sm btn-cal" data-emp="${esc(emp.id)}">Availability</button>
                <button type="button" class="btn btn--primary btn--sm btn-assign" data-emp="${esc(emp.id)}" ${
                    canAssign ? "" : "disabled"
                }>Assign</button>
                <button type="button" class="btn btn--danger btn--sm btn-del-emp" data-emp="${esc(emp.id)}">Delete</button>
              </td>
            </tr>
          `;
            })
            .join("");

        tbody.querySelectorAll(".btn-cal").forEach((btn) =>
            btn.addEventListener("click", () => openVacationCalendar(btn.dataset.emp))
        );
        tbody.querySelectorAll(".btn-assign").forEach((btn) =>
            btn.addEventListener("click", (ev) =>
                openAssignPopup(btn.dataset.emp, btn, { mode: "create" })
            )
        );
        tbody.querySelectorAll(".btn-show-asg").forEach((btn) =>
            btn.addEventListener("click", () => openEmployeeAssignmentsModal(btn.dataset.emp))
        );
        tbody.querySelectorAll(".btn-del-emp").forEach((btn) =>
            btn.addEventListener("click", () => confirmDeleteEmployee(btn.dataset.emp))
        );

        tbody.querySelectorAll(".cell-pos").forEach((cell) =>
            cell.addEventListener("click", (ev) => {
                ev.stopPropagation();
                activatePositionEditor(cell.dataset.emp, cell);
            })
        );
        tbody.querySelectorAll(".cell-sal").forEach((cell) =>
            cell.addEventListener("click", (ev) => {
                ev.stopPropagation();
                activateSalaryEditor(cell.dataset.emp, cell);
            })
        );
    }

    function positionCell(emp) {
        return `
          <span class="pos-view">${esc(emp.position)}</span>
        `;
    }

    let editingPosEmp = null;
    function activatePositionEditor(employeeId, cell) {
        if (editingPosEmp) return;
        editingPosEmp = employeeId;
        const data = getCurrentMonthData();
        const emp = data.employees.find((e) => e.id === employeeId);
        if (!emp) return;
        const opts = POSITIONS.map(
            (p) =>
                `<option value="${esc(p)}" ${p === emp.position ? "selected" : ""}>${esc(p)}</option>`
        ).join("");
        cell.innerHTML = `<select class="inline-pos">${opts}</select>`;
        const sel = cell.querySelector("select");

        function save() {
            updateEmployeeField(employeeId, { position: sel.value });
            editingPosEmp = null;
        }

        sel.addEventListener("change", save);
        sel.addEventListener("blur", save);
        sel.focus();
    }

    let editingSalEmp = null;
    function activateSalaryEditor(employeeId, cell) {
        if (editingSalEmp) return;
        editingSalEmp = employeeId;
        const data = getCurrentMonthData();
        const emp = data.employees.find((e) => e.id === employeeId);
        if (!emp) return;
        const cur = String(emp.salary);
        cell.innerHTML = `<input class="inline-sal" type="text" value="${esc(cur)}" />`;
        const inp = cell.querySelector("input");
        inp.focus();
        inp.select();

        function cancel() {
            editingSalEmp = null;
            saveAndRefresh();
        }

        inp.addEventListener("keydown", (ev) => {
            if (ev.key === "Escape") cancel();
            if (ev.key === "Enter") commit();
        });
        inp.addEventListener("blur", commit);

        function commit() {
            if (editingSalEmp !== employeeId) return;
            const v = inp.value.trim();
            editingSalEmp = null;
            if (validMoney2(v)) {
                updateEmployeeField(employeeId, { salary: v });
                return;
            }
            saveAndRefresh();
        }
    }

    /** ---- Header controls ---- */

    function thSort(view, key, label) {
        const st = view === "projects" ? App.projectSort : App.employeeSort;
        return `<button type="button" class="th-sort" data-action="sort" data-view="${view}" data-col="${esc(key)}">${esc(
            label
        )} ${sortIcon(st, key)}</button>`;
    }

    function thFilter(view, key) {
        const active =
            (view === "projects" && App.projectFilters[key]) ||
            (view === "employees" && App.employeeFilters[key]);
        return `<button type="button" class="filter-btn ${active ? "is-active" : ""}" data-action="filter" data-view="${view}" data-col="${esc(
            key
        )}" title="Filter">⌕</button>`;
    }

    function wireHeaderInteractions(thead, view) {
        thead.querySelectorAll('[data-action="sort"]').forEach((btn) => {
            btn.addEventListener("click", () => {
                toggleSort(view, btn.dataset.col);
            });
        });
        thead.querySelectorAll('[data-action="filter"]').forEach((btn) => {
            btn.addEventListener("click", (ev) => openColumnFilter(view, btn.dataset.col, btn));
        });
    }

    function openColumnFilter(view, col, anchor) {
        if (view === "projects") {
            if (col === "companyName") {
                openFilterPopup({
                    type: "text",
                    label: "Company Name",
                    initial: App.projectFilters.companyName,
                    anchor,
                    onApply: (v) => {
                        App.projectFilters.companyName = v;
                    },
                });
            } else if (col === "projectName") {
                openFilterPopup({
                    type: "text",
                    label: "Project Name",
                    initial: App.projectFilters.projectName,
                    anchor,
                    onApply: (v) => {
                        App.projectFilters.projectName = v;
                    },
                });
            }
        } else {
            if (col === "firstName") {
                openFilterPopup({
                    type: "text",
                    label: "Name",
                    initial: App.employeeFilters.firstName,
                    anchor,
                    onApply: (v) => {
                        App.employeeFilters.firstName = v;
                    },
                });
            } else if (col === "lastName") {
                openFilterPopup({
                    type: "text",
                    label: "Surname",
                    initial: App.employeeFilters.lastName,
                    anchor,
                    onApply: (v) => {
                        App.employeeFilters.lastName = v;
                    },
                });
            } else if (col === "position") {
                openFilterPopup({
                    type: "position",
                    label: "Position",
                    initial: App.employeeFilters.position,
                    anchor,
                    onApply: (v) => {
                        App.employeeFilters.position = v;
                    },
                });
            } else if (col === "projectText") {
                openFilterPopup({
                    type: "text",
                    label: "Project contains",
                    initial: App.employeeFilters.projectText,
                    anchor,
                    onApply: (v) => {
                        App.employeeFilters.projectText = v;
                    },
                });
            }
        }
    }

    /** ---- Detail modals ---- */

    function refreshOpenDetailIfAny() {
        if (!openDetailKind || $("modal-center").hidden) return;
        const { kind, id } = openDetailKind;
        if (kind === "projectEmployees") {
            const el = $("pe-body");
            if (el) el.innerHTML = renderProjectEmployeesBody(id);
        }
        if (kind === "employeeAssignments") {
            const el = $("ea-body");
            if (el) {
                el.innerHTML = renderEmployeeAssignmentsBody(id);
                wireAssignmentsModalInteractions(id);
            }
        }
    }

    function modalShell(title, inner) {
        return `
          <div class="modal__header">
            <strong>${esc(title)}</strong>
            <button type="button" class="icon-btn" data-mclose="1">×</button>
          </div>
          <div class="modal__body">${inner}</div>
        `;
    }

    let centerApi = null;

    function attachModalClose(api) {
        $("modal-center")
            .querySelector("[data-mclose]")
            ?.addEventListener("click", () => api.close());
    }

    function openProjectEmployeesModal(projectId) {
        const proj = getCurrentMonthData().projects.find((p) => p.id === projectId);
        if (!proj) return;
        const inner = `<div id="pe-body">${renderProjectEmployeesBody(projectId)}</div>`;
        centerApi = showCenterModal(modalShell(`${proj.projectName} — Employees`, inner));
        attachModalClose(centerApi);
        openDetailKind = { kind: "projectEmployees", id: projectId };
    }

    function renderProjectEmployeesBody(projectId) {
        const data = getCurrentMonthData();
        const proj = data.projects.find((p) => p.id === projectId);
        if (!proj) return "";
        const links = assignmentsForProject(data.employees, projectId);
        if (!links.length) return `<div class="empty-state">No employees assigned to this project.</div>`;

        const rows = links
            .slice()
            .sort((a, b) =>
                `${a.employee.firstName} ${a.employee.lastName}`.localeCompare(
                    `${b.employee.firstName} ${b.employee.lastName}`
                )
            )
            .map(({ employee, assignment }) => {
                const fin = employeeAssignmentFinance(
                    Y(),
                    M(),
                    employee,
                    assignment,
                    data.employees,
                    data.projects
                );
                const vac = [...(employee.vacationDays || [])].sort((a, b) => a - b).join(", ");
                const name = `${employee.firstName} ${employee.lastName}`;
                return `
            <tr>
              <td>
                <button type="button" class="linklike pe-emp" data-emp="${esc(employee.id)}" data-proj="${esc(
                    projectId
                )}">${esc(name)}</button>
              </td>
              <td>${assignment.capacity.toFixed(2)}</td>
              <td>${assignment.fit.toFixed(2)}</td>
              <td>${vac || "—"}</td>
              <td>${fin.effectiveCapacity.toFixed(3)}</td>
              <td>${money(fin.revenue)}</td>
              <td>${money(fin.cost)}</td>
              <td class="${colorClass(fin.profit)}">${money(fin.profit)}</td>
              <td style="white-space:nowrap;">
                <button type="button" class="btn btn--secondary btn--sm btn-edit-asg-p" data-emp="${esc(
                    employee.id
                )}" data-proj="${esc(projectId)}">Edit</button>
                <button type="button" class="btn btn--danger btn--sm btn-u-p" data-emp="${esc(
                    employee.id
                )}" data-proj="${esc(projectId)}">Unassign</button>
              </td>
            </tr>
          `;
            })
            .join("");

        return `
          <table class="detail-table">
            <thead><tr><th>Employee</th><th>Cap.</th><th>Fit</th><th>Vacation days</th><th>Eff.</th><th>Revenue</th><th>Cost</th><th>Profit</th><th>Actions</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        `;
    }

    function openEmployeeAssignmentsModal(employeeId) {
        const emp = getCurrentMonthData().employees.find((e) => e.id === employeeId);
        if (!emp) return;
        const inner = `<div id="ea-body">${renderEmployeeAssignmentsBody(employeeId)}</div>`;
        centerApi = showCenterModal(modalShell(`${emp.firstName} ${emp.lastName} — Assignments`, inner));
        attachModalClose(centerApi);
        openDetailKind = { kind: "employeeAssignments", id: employeeId };
        wireAssignmentsModalInteractions(employeeId);
    }

    function renderEmployeeAssignmentsBody(employeeId) {
        const data = getCurrentMonthData();
        const emp = data.employees.find((e) => e.id === employeeId);
        if (!emp || !(emp.assignments || []).length) {
            return `<div class="empty-state">No assignments.</div>`;
        }
        const sorted = [...emp.assignments].sort((a, b) => {
            const pa = data.projects.find((p) => p.id === a.projectId);
            const pb = data.projects.find((p) => p.id === b.projectId);
            return String(pa?.projectName || "").localeCompare(String(pb?.projectName || ""));
        });
        const rows = sorted
            .map((a) => {
                const p = data.projects.find((x) => x.id === a.projectId);
                const fin = employeeAssignmentFinance(Y(), M(), emp, a, data.employees, data.projects);
                const pname = p ? p.projectName : "(removed)";
                return `
          <tr>
            <td>
              <button type="button" class="linklike ea-proj" data-proj="${esc(a.projectId)}" data-emp="${esc(
                    emp.id
                )}">${esc(pname)}</button>
            </td>
            <td>${a.capacity.toFixed(2)}</td>
            <td>${a.fit.toFixed(2)}</td>
            <td>${[...(emp.vacationDays || [])].sort((x, y) => x - y).join(", ") || "—"}</td>
            <td>${fin.effectiveCapacity.toFixed(3)}</td>
            <td>${money(fin.revenue)}</td>
            <td>${money(fin.cost)}</td>
            <td class="${colorClass(fin.profit)}">${money(fin.profit)}</td>
            <td style="white-space:nowrap;">
              <button type="button" class="btn btn--secondary btn--sm btn-edit-asg-e" data-emp="${esc(
                  emp.id
              )}" data-proj="${esc(a.projectId)}">Edit</button>
              <button type="button" class="btn btn--danger btn--sm btn-u-e" data-emp="${esc(emp.id)}" data-proj="${esc(
                    a.projectId
                )}">Unassign</button>
            </td>
          </tr>
        `;
            })
            .join("");
        return `
          <table class="detail-table">
            <thead><tr><th>Project</th><th>Cap.</th><th>Fit</th><th>Vacation</th><th>Eff.</th><th>Revenue</th><th>Cost</th><th>Profit</th><th>Actions</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        `;
    }

    function wireAssignmentsModalInteractions(employeeId) {
        const body = $("modal-center");
        body.querySelectorAll(".ea-proj").forEach((btn) =>
            btn.addEventListener("click", (ev) => {
                ev.stopPropagation();
                openActionMenuForProjectLink(ev, btn.dataset.proj, btn.dataset.emp);
            })
        );
        body.querySelectorAll(".btn-u-e").forEach((btn) =>
            btn.addEventListener("click", () => openUnassignModal(btn.dataset.emp, btn.dataset.proj))
        );
        body.querySelectorAll(".btn-edit-asg-e").forEach((btn) =>
            btn.addEventListener("click", () =>
                openEditAssignmentNear(btn.dataset.emp, btn.dataset.proj, btn)
            )
        );
    }

    document.addEventListener("click", (ev) => {
        /** dynamic re-wire for refreshed project employees modal */
        const m = $("modal-center");
        if (m.hidden) return;
        const t = ev.target;
        if (!(t instanceof Element)) return;

        const peEmp = t.closest(".pe-emp");
        if (peEmp) {
            ev.preventDefault();
            openActionMenuForEmployeeLink(ev, peEmp.dataset.emp, peEmp.dataset.proj);
        }
        const editP = t.closest(".btn-edit-asg-p");
        if (editP) openEditAssignmentNear(editP.dataset.emp, editP.dataset.proj, editP);

        const uP = t.closest(".btn-u-p");
        if (uP) openUnassignModal(uP.dataset.emp, uP.dataset.proj);
    });

    /** ---- Action menu ---- */

    function hideActionMenu() {
        $("action-menu-backdrop").hidden = true;
        $("action-menu").hidden = true;
        $("action-menu").innerHTML = "";
    }

    function showActionMenu(x, y, actions) {
        hideActionMenu();
        $("action-menu-backdrop").hidden = false;
        const menu = $("action-menu");
        menu.hidden = false;
        menu.innerHTML = actions.map((a) => `<button type="button" data-ak="${esc(a.key)}">${esc(a.label)}</button>`).join("");
        menu.style.left = `${Math.min(window.innerWidth - 220, Math.max(10, x))}px`;
        menu.style.top = `${Math.min(window.innerHeight - 120, Math.max(10, y))}px`;

        $("action-menu-backdrop").onclick = hideActionMenu;
        menu.querySelectorAll("button").forEach((btn) =>
            btn.addEventListener("click", () => {
                const ak = btn.getAttribute("data-ak");
                const act = actions.find((a) => a.key === ak);
                act?.onClick();
                hideActionMenu();
            })
        );
    }

    function openActionMenuForEmployeeLink(ev, employeeId, projectId) {
        const pt = { x: ev.clientX, y: ev.clientY };
        showActionMenu(pt.x, pt.y, [
            {
                key: "seeEmp",
                label: "See at Employees",
                onClick: () => {
                    const emp = getCurrentMonthData().employees.find((e) => e.id === employeeId);
                    if (!emp) return;
                    App.currentView = "employees";
                    App.employeeFilters.firstName = emp.firstName;
                    App.employeeFilters.lastName = emp.lastName;
                    App.employeeFilters.position = "";
                    App.employeeFilters.projectText = "";
                    App.projectFilters.companyName = "";
                    App.projectFilters.projectName = "";
                    saveAndRefresh();
                },
            },
            {
                key: "un",
                label: "Unassign",
                onClick: () => openUnassignModal(employeeId, projectId),
            },
        ]);
    }

    function openActionMenuForProjectLink(ev, projectId, employeeId) {
        const pt = { x: ev.clientX, y: ev.clientY };
        showActionMenu(pt.x, pt.y, [
            {
                key: "seePr",
                label: "See at Projects",
                onClick: () => {
                    const p = getCurrentMonthData().projects.find((x) => x.id === projectId);
                    if (!p) return;
                    App.currentView = "projects";
                    App.projectFilters.projectName = p.projectName;
                    App.projectFilters.companyName = "";
                    App.employeeFilters.firstName = "";
                    App.employeeFilters.lastName = "";
                    App.employeeFilters.position = "";
                    App.employeeFilters.projectText = "";
                    saveAndRefresh();
                },
            },
            {
                key: "un",
                label: "Unassign",
                onClick: () => openUnassignModal(employeeId, projectId),
            },
        ]);
    }

    /** ---- Assign / edit popup ---- */

    function closeAssignPopup() {
        if (!assignCtx) return;
        window.removeEventListener("scroll", assignReposition, true);
        window.removeEventListener("resize", assignReposition);
        $("assign-backdrop").hidden = true;
        $("assign-popup").hidden = true;
        $("assign-popup").innerHTML = "";
        assignCtx = null;
        assignReposition = null;
    }

    function positionAssignPopup(anchor) {
        const pop = $("assign-popup");
        const r = anchor.getBoundingClientRect();
        const pw = pop.offsetWidth || 360;
        const ph = pop.offsetHeight || 320;
        let left = r.left;
        let top = r.bottom + 6;
        if (left + pw > window.innerWidth - 8) left = window.innerWidth - pw - 8;
        if (left < 8) left = 8;
        if (top + ph > window.innerHeight - 8) top = r.top - ph - 6;
        if (top < 8) top = 8;
        pop.style.left = `${left}px`;
        pop.style.top = `${top}px`;
    }

    function openAssignPopup(employeeId, anchor, opts) {
        closeAssignPopup();
        const data = getCurrentMonthData();
        const emp = data.employees.find((e) => e.id === employeeId);
        if (!emp) return;
        $("assign-backdrop").hidden = false;

        assignCtx = { employeeId, anchor, mode: opts.mode === "edit" ? "edit" : "create", projectId: opts.projectId };

        $("assign-popup").hidden = false;
        $("assign-popup").innerHTML = assignMarkup(emp);
        $("assign-backdrop").onclick = closeAssignPopup;
        $("as-x").addEventListener("click", closeAssignPopup);

        const capRange = $("as-cap");
        const fitRange = $("as-fit");
        const projSel = $("as-proj");

        projSel.disabled = opts.mode === "edit";
        projSel.innerHTML =
            `<option value="">Select project...</option>` +
            data.projects
                .map((p) => {
                    const fin = projectFinancials(Y(), M(), data.employees, p);
                    const usedEff = fin.usedEffectiveCapacity.toFixed(2);
                    const capTot = Number(p.capacity);
                    const label = `${p.projectName} (${usedEff}/${capTot})`;
                    return `<option value="${esc(p.id)}">${esc(label)}</option>`;
                })
                .join("");

        let baseOther = totalAssignedCapacity(emp);
        if (opts.mode === "edit") {
            const ex = emp.assignments.find((a) => a.projectId === opts.projectId);
            if (!ex) {
                closeAssignPopup();
                return;
            }
            baseOther -= ex.capacity || 0;
            projSel.value = opts.projectId;
            capRange.value = String(ex.capacity);
            fitRange.value = String(ex.fit);
        } else {
            capRange.value = "1.0";
            fitRange.value = "0.8";
            projSel.value = "";
        }

        function availForAssignments() {
            return Math.round((1.5 - baseOther) * 10) / 10;
        }

        function clampCap(v) {
            const avail = availForAssignments();
            return Math.max(0, Math.min(avail, Math.round(Number(v) * 10) / 10));
        }

        $("as-cancel").onclick = closeAssignPopup;
        $("as-save").onclick = () => {
            const proj = projSel.value;
            let cap = Number(capRange.value);
            let fit = Number(fitRange.value);
            cap = clampCap(cap);
            if (!proj) return;
            const res = assignEmployee(employeeId, proj, cap, fit, {});
            if (res.ok) {
                closeAssignPopup();
            } else {
                $("as-msg").textContent = res.error || "Invalid";
            }
        };

        function renderPreview() {
            $("as-msg").textContent = "";
            const availHeadroom = Math.max(0, Math.round(availForAssignments() * 10) / 10);
            capRange.setAttribute("max", String(availHeadroom));

            let rawCapSlider = Math.round(Number(capRange.value) * 10) / 10;
            rawCapSlider = Math.max(0, Math.min(availHeadroom, rawCapSlider));
            capRange.value = String(rawCapSlider);

            const projId = projSel.value;
            const projectedTotal = baseOther + rawCapSlider;

            $("as-cap-lbl").textContent = rawCapSlider.toFixed(1);

            $("as-current").textContent = `${totalAssignedCapacity(emp).toFixed(2)}/1.5`;
            $("as-available").textContent = availHeadroom.toFixed(1);
            $("as-predict").textContent = `${projectedTotal.toFixed(2)}/1.5`;

            fitRange.value = String(Math.round(Number(fitRange.value) * 10) / 10);
            const fit = Math.max(0, Math.min(1, Math.round(Number(fitRange.value) * 10) / 10));
            $("as-fit-lbl").textContent = fit.toFixed(1);

            const coef = vacationCoefficient(Y(), M(), emp.vacationDays || []);
            const eff = projId ? rawCapSlider * fit * coef : 0;
            $("as-eff").textContent = eff.toFixed(3);

            if (!projId) {
                $("as-cap-warn").textContent = "";
                return;
            }
            const p = data.projects.find((x) => x.id === projId);
            if (!p) return;
            const fin = projectFinancials(Y(), M(), data.employees, p);
            const currentUsed = fin.usedEffectiveCapacity;
            let selfOldEff = 0;
            if (opts.mode === "edit") {
                const oldAs = emp.assignments.find((a) => a.projectId === opts.projectId);
                if (oldAs)
                    selfOldEff = effectiveCapacity(oldAs, coef);
            }
            const predictedForProject = currentUsed - selfOldEff + eff;
            const over = predictedForProject > (p.capacity || 0) + 1e-6;
            $("as-cap-warn").textContent = over
                ? "Warning: project effective capacity will exceed project capacity (allowed)."
                : "";
        }

        capRange.addEventListener("input", renderPreview);
        fitRange.addEventListener("input", renderPreview);
        projSel.addEventListener("change", renderPreview);

        const place = () => {
            renderPreview();
            positionAssignPopup(anchor);
        };
        place();
        requestAnimationFrame(place);

        assignReposition = () => positionAssignPopup(anchor);
        window.addEventListener("scroll", assignReposition, true);
        window.addEventListener("resize", assignReposition);
    }

    function assignMarkup(emp) {
        return `
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.5rem;">
            <strong>Assign</strong>
            <button type="button" class="icon-btn" id="as-x" style="width:32px;height:32px;">×</button>
          </div>
          <div style="font-size:12px;color:var(--muted);">${esc(emp.firstName)} ${esc(emp.lastName)}</div>
          <div style="font-size:12px;margin:0.35rem 0;">Current capacity: <span id="as-current"></span></div>
          <div style="font-size:12px;">Available headroom on this assignment: <span id="as-available"></span></div>
          <div style="font-size:12px;">Predicted total capacity: <span id="as-predict"></span></div>
          <div class="form-field" style="margin-top:0.65rem;">
            <label>Project</label>
            <select id="as-proj"></select>
          </div>
          <div class="slider-row">
            <label>Capacity (<span id="as-cap-lbl">0</span>)</label>
            <input id="as-cap" type="range" min="0" max="1.5" step="0.1" />
          </div>
          <div class="slider-row">
            <label>Fit <span id="as-fit-lbl"></span></label>
            <input id="as-fit" type="range" min="0" max="1" step="0.1" />
          </div>
          <div style="font-size:12px;">Effective (preview): <span id="as-eff"></span></div>
          <div id="as-cap-warn" style="font-size:12px;color:var(--warn);margin-top:0.35rem;"></div>
          <div id="as-msg" style="font-size:12px;color:var(--danger-strong);min-height:1em;"></div>
          <div style="display:flex;gap:0.5rem;justify-content:flex-end;margin-top:0.75rem;">
            <button type="button" class="btn btn--secondary btn--sm" id="as-cancel">Cancel</button>
            <button type="button" class="btn btn--primary btn--sm" id="as-save">Save</button>
          </div>
        `;
    }

    function openEditAssignmentNear(employeeId, projectId, anchor) {
        openAssignPopup(employeeId, anchor, { mode: "edit", projectId });
    }

    /** ---- Unassign modal ---- */

    function openUnassignModal(employeeId, projectId) {
        const data = getCurrentMonthData();
        const emp = data.employees.find((e) => e.id === employeeId);
        const proj = data.projects.find((p) => p.id === projectId);
        if (!emp || !proj) return;
        const asg = emp.assignments.find((a) => a.projectId === projectId);
        if (!asg) return;

        const beforeFin = projectFinancials(Y(), M(), data.employees, proj);
        const beforeEmpFin = employeeAssignmentFinance(Y(), M(), emp, asg, data.employees, data.projects);

        const afterEmp = deepClone(emp);
        afterEmp.assignments = afterEmp.assignments.filter((a) => a.projectId !== projectId);
        const afterEmployees = data.employees.map((e) => (e.id === emp.id ? afterEmp : e));
        const afterFin = projectFinancials(Y(), M(), afterEmployees, proj);

        const salaryShare = (emp.salary || 0) * (asg.capacity || 0);
        const coef = vacationCoefficient(Y(), M(), emp.vacationDays || []);
        const capForRev = Math.max(proj.capacity || 0, beforeFin.usedEffectiveCapacity);
        const empEff = effectiveCapacity(asg, coef);
        const budgetShare = capForRev > 0 ? (proj.budget * empEff) / capForRev : 0;

        const html =
            modalShell("Confirm Unassign", `
            <div style="font-size:14px;line-height:1.5;color:var(--modal-text);">
              <div><strong>Employee:</strong> ${esc(emp.firstName)} ${esc(emp.lastName)}</div>
              <div><strong>Project:</strong> ${esc(proj.projectName)}</div>
              <div><strong>Assigned capacity:</strong> ${asg.capacity.toFixed(2)}</div>
              <div><strong>Salary × capacity:</strong> ${money(salaryShare)}</div>
              <div><strong>Budget share (eff. capacity):</strong> ${money(budgetShare)}</div>
              <div><strong>Assignment profit:</strong> <span class="${colorClass(
                  beforeEmpFin.profit
              )}">${money(beforeEmpFin.profit)}</span></div>
              <hr style="border:none;border-top:1px solid var(--border);margin:0.75rem 0;">
              <div><strong>Project income (before → after):</strong>
                <span class="${colorClass(beforeFin.estimatedIncome)}">${money(beforeFin.estimatedIncome)}</span>
                →
                <span class="${colorClass(afterFin.estimatedIncome)}">${money(afterFin.estimatedIncome)}</span>
              </div>
              <div><strong>Project used effective capacity (before → after):</strong>
                ${beforeFin.usedEffectiveCapacity.toFixed(3)} → ${afterFin.usedEffectiveCapacity.toFixed(3)}
              </div>
            </div>
            <div class="form-actions" style="margin-top:1rem;">
              <button type="button" class="btn btn--secondary" id="uf-cancel">Cancel</button>
              <button type="button" class="btn btn--danger" id="uf-ok">Confirm Unassign</button>
            </div>
          `);

        const api = showFrontModal(html);
        attachFrontClose(api);
        $("uf-cancel").onclick = () => api.close();
        $("uf-ok").onclick = () => {
            unassignEmployeeProject(employeeId, projectId);
            api.close();
            closeAssignPopup();
            hideActionMenu();
        };
    }

    /** ---- Deletes ---- */

    function confirmDeleteEmployee(employeeId) {
        const emp = getCurrentMonthData().employees.find((e) => e.id === employeeId);
        if (!emp) return;
        const html =
            modalShell("Delete Employee", `
          <div>Delete employee <strong>${esc(emp.firstName)} ${esc(emp.lastName)}</strong> from this month? Assignments will be removed.</div>
          <div class="form-actions" style="margin-top:1rem;">
            <button type="button" class="btn btn--secondary" id="d-cancel">Cancel</button>
            <button type="button" class="btn btn--danger" id="d-ok">Delete</button>
          </div>
        `);
        const api = showCenterModal(html);
        attachModalClose(api);
        $("d-cancel").onclick = () => api.close();
        $("d-ok").onclick = () => {
            deleteEmployee(employeeId);
            api.close();
            openDetailKind = null;
        };
    }

    function confirmDeleteProject(projectId) {
        const p = getCurrentMonthData().projects.find((x) => x.id === projectId);
        if (!p) return;
        const html =
            modalShell("Delete Project", `
          <div>Delete project <strong>${esc(p.projectName)}</strong>? All employees will be unassigned from it in this month.</div>
          <div class="form-actions" style="margin-top:1rem;">
            <button type="button" class="btn btn--secondary" id="dp-cancel">Cancel</button>
            <button type="button" class="btn btn--danger" id="dp-ok">Delete</button>
          </div>
        `);
        const api = showCenterModal(html);
        attachModalClose(api);
        $("dp-cancel").onclick = () => api.close();
        $("dp-ok").onclick = () => {
            deleteProject(projectId);
            api.close();
            openDetailKind = null;
        };
    }

    /** ---- Vacation calendar ---- */

    function openVacationCalendar(employeeId) {
        const data = getCurrentMonthData();
        const emp = data.employees.find((e) => e.id === employeeId);
        if (!emp) return;

        let draft = [...(emp.vacationDays || [])];

        function renderCalBody() {
            const dim = getDaysInMonth(Y(), M());
            const dow = MONTH_NAMES[M()] + " " + Y();
            const header = `
            <div class="weekday-row">
              ${["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=>`<div>${d}</div>`).join("")}
            </div>
          `;

            let cells = '';
            let startPad = getWeekday(Y(), M(), 1);
            // Sunday = 0, align first day
            for (let i=0;i<startPad;i++) cells += `<div/>`;
            const today = new Date();
            const isThisMonthToday = today.getFullYear() === Y() && today.getMonth() === M();

            for (let d = 1; d <= dim; d++) {
                const wkend = isWeekendDay(Y(), M(), d);
                const sel = draft.includes(d);
                const cls = ["calendar-day"]
                    .concat(wkend ? ["is-weekend"] : [])
                    .concat(isThisMonthToday && d === today.getDate() ? ["is-today"] : [])
                    .concat(sel ? ["is-selected","is-vacation"] : [])
                    .join(" ");
                cells += `
              <button type="button" class="${cls}" data-day="${d}">${d}</button>
            `;
            }

            const wdTot = countWorkingDaysInMonth(Y(), M());
            const vwd = countVacationWeekdays(Y(), M(), draft);
            const workingEffective = wdTot - vwd;
            const vacStr = formatVacationRanges(Y(), M(), draft);

            return `
            <div>
              <div style="margin-bottom:0.5rem;font-weight:650;">${esc(dow)}</div>
              ${header}
              <div class="calendar-grid">${cells}</div>
              <div style="margin-top:0.75rem;font-size:13px;">Working days: <strong>${workingEffective}/${wdTot}</strong></div>
              <div style="margin-top:0.35rem;font-size:12px;color:var(--muted);">Vacations: ${esc(vacStr || "—")}</div>
              <div class="form-actions" style="margin-top:1rem;">
                <button type="button" class="btn btn--secondary" id="vc-clear">Clear</button>
                <button type="button" class="btn btn--primary" id="vc-save">Set Vacation</button>
              </div>
            </div>
          `;
        }

        const html = modalShell(`Availability — ${emp.firstName} ${emp.lastName}`, `<div id="vc-root">${renderCalBody()}</div>`);
        const api = showCenterModal(html);
        attachModalClose(api);

        function wire() {
            const root = $("vc-root");
            root.querySelectorAll(".calendar-day").forEach((btn) =>
                btn.addEventListener("click", () => {
                    const d = Number(btn.dataset.day);
                    if (draft.includes(d)) draft = draft.filter((x) => x !== d);
                    else draft.push(d);
                    root.innerHTML = renderCalBody();
                    wire();
                })
            );
            $("vc-clear").onclick = () => {
                draft = [];
                root.innerHTML = renderCalBody();
                wire();
            };
            $("vc-save").onclick = () => {
                setVacationDays(employeeId, draft);
                api.close();
            };
        }
        wire();
    }

    /** ---- Seed ---- */

    function openSeedModal() {
        const cur = getCurrentPeriodKey();
        const keys = Object.keys(App.monthlyData).filter((k) => k !== cur);
        if (!keys.length) {
            const api = showCenterModal(
                modalShell("Seed Data", `<div class="empty-state">No other months to copy from.</div>`)
            );
            attachModalClose(api);
            return;
        }

        const rows = keys
            .map((k) => {
                const blob = App.monthlyData[k];
                const [yy, mm] = k.split("-").map(Number);
                const inc = totalEstimatedIncomeAcrossProjects(yy, mm, blob.employees, blob.projects);
                return { k, yy, mm, blob, inc };
            })
            .sort((a, b) => (a.yy - b.yy) * 12 + a.mm - (b.yy * 12 + b.mm));

        const body = `
        <table class="detail-table">
          <thead>
            <tr><th>Period</th><th>Projects</th><th>Employees</th><th>Total est. income</th><th></th></tr>
          </thead>
          <tbody>
            ${rows
                .map((r) => {
                    return `
                <tr>
                  <td>${esc(MONTH_NAMES[r.mm])} ${r.yy}</td>
                  <td>${r.blob.projects.length}</td>
                  <td>${r.blob.employees.length}</td>
                  <td class="${colorClass(r.inc)}">${money(r.inc)}</td>
                  <td><button type="button" class="btn btn--primary btn--sm seed-one" data-key="${esc(
                      r.k
                  )}">Seed</button></td>
                </tr>
              `;
                })
                .join("")}
          </tbody>
        </table>
      `;

        const api = showCenterModal(modalShell("Seed from month", body));
        attachModalClose(api);
        $("modal-center").querySelectorAll(".seed-one").forEach((btn) =>
            btn.addEventListener("click", () => {
                const key = btn.getAttribute("data-key");
                const [yy, mm] = key.split("-").map(Number);
                if (
                    !confirm(
                        `Copy data from ${MONTH_NAMES[mm]} ${yy} into ${MONTH_NAMES[M()]} ${Y()}? Vacations in the current month will be cleared.`
                    )
                )
                    return;
                seedMonthFrom(key);
                api.close();
            })
        );
    }

    /** ---- Active filter chips ---- */
    function renderFilterChips() {
        const pRoot = $("project-filter-chips");
        const chips = [];
        const addChip = (label, onRemove) => chips.push({ label, onRemove });

        if (App.projectFilters.companyName.trim())
            addChip(`Company Name: ${App.projectFilters.companyName}`, () => {
                App.projectFilters.companyName = "";
                saveAndRefresh();
            });
        if (App.projectFilters.projectName.trim())
            addChip(`Project Name: ${App.projectFilters.projectName}`, () => {
                App.projectFilters.projectName = "";
                saveAndRefresh();
            });

        const pRendered = [];
        if (chips.length >= 2) {
            pRendered.push({
                html: `<span class="chip chip--clear">Clear Filters <button type="button">×</button></span>`,
                onRemove: () => {
                    App.projectFilters.companyName = "";
                    App.projectFilters.projectName = "";
                    saveAndRefresh();
                },
            });
        }
        chips.forEach((c) => {
            pRendered.push({
                html: `<span class="chip">${esc(c.label)} <button type="button">×</button></span>`,
                onRemove: c.onRemove,
            });
        });
        pRoot.innerHTML = pRendered.map((x) => x.html).join("");
        [...pRoot.querySelectorAll(".chip")].forEach((el, idx) => {
            el.querySelector("button").onclick = () => pRendered[idx].onRemove();
        });

        const eRoot = $("employee-filter-chips");
        const echips = [];
        const addE = (label, remover) =>
            echips.push({
                html: `<span class="chip">${esc(label)} <button type="button">×</button></span>`,
                onRemove: remover,
            });

        if (App.employeeFilters.firstName.trim())
            addE(`Name: ${App.employeeFilters.firstName}`, () => {
                App.employeeFilters.firstName = "";
                saveAndRefresh();
            });
        if (App.employeeFilters.lastName.trim())
            addE(`Surname: ${App.employeeFilters.lastName}`, () => {
                App.employeeFilters.lastName = "";
                saveAndRefresh();
            });
        if (App.employeeFilters.position.trim())
            addE(`Position: ${App.employeeFilters.position}`, () => {
                App.employeeFilters.position = "";
                saveAndRefresh();
            });
        if (App.employeeFilters.projectText.trim())
            addE(`Project: ${App.employeeFilters.projectText}`, () => {
                App.employeeFilters.projectText = "";
                saveAndRefresh();
            });

        let eRendered = echips.slice();
        if (echips.length >= 2) {
            eRendered = [
                {
                    html: `<span class="chip chip--clear">Clear Filters <button type="button">×</button></span>`,
                    onRemove: () => {
                        App.employeeFilters.firstName = "";
                        App.employeeFilters.lastName = "";
                        App.employeeFilters.position = "";
                        App.employeeFilters.projectText = "";
                        saveAndRefresh();
                    },
                },
                ...echips,
            ];
        }
        eRoot.innerHTML = eRendered.map((x) => x.html).join("");
        [...eRoot.querySelectorAll(".chip")].forEach((el, idx) => {
            el.querySelector("button").onclick = () => eRendered[idx].onRemove();
        });
    }
})();
