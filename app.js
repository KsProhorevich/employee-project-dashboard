const POSITIONS = ["Junior", "Middle", "Senior", "Lead", "Architect", "BO"];

const MONTH_NAMES = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
];

const App = {
    monthlyData: {},
    currentMonth: 0,
    currentYear: 2026,
    currentView: "projects",
    sidebarCollapsed: false,
    projectSort: { key: null, dir: null },
    employeeSort: { key: null, dir: null },
    projectFilters: { companyName: "", projectName: "" },
    employeeFilters: { firstName: "", lastName: "", position: "", projectText: "" },
};

function clampPeriodYear(year) {
    if (year < 2025) return 2025;
    if (year > 2027) return 2027;
    return year;
}

function defaultPeriod() {
    const now = new Date();
    return {
        month: now.getMonth(),
        year: clampPeriodYear(now.getFullYear()),
    };
}

function getCurrentPeriodKey() {
    return `${App.currentYear}-${App.currentMonth}`;
}

function getCurrentMonthData() {
    const key = getCurrentPeriodKey();
    if (!App.monthlyData[key]) {
        App.monthlyData[key] = { employees: [], projects: [] };
        saveData(App.monthlyData);
    }
    return App.monthlyData[key];
}

function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
}

function saveAndRefresh() {
    saveData(App.monthlyData);
    if (typeof window.renderDashboard === "function") window.renderDashboard();
}

/** ---- Validation helpers ---- */

function lettersOnlyName(value) {
    return /^[\p{L}]{3,}$/u.test(String(value || "").trim());
}

function alphanumericField(value, minLen) {
    const s = String(value || "").trim();
    return s.length >= minLen && /^[a-zA-Z0-9 ]+$/.test(s);
}

function validMoney2(value) {
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 0) return false;
    const s = String(value).trim();
    if (!/^\d+(\.\d{1,2})?$/.test(s)) return false;
    return Math.round(n * 100) === n * 100;
}

function validIntCapacity(value) {
    const n = Number(value);
    return Number.isInteger(n) && n >= 1;
}

function dobValidAndAdult(isoDate) {
    if (!isoDate) return false;
    const birth = new Date(isoDate + "T12:00:00");
    if (Number.isNaN(birth.getTime())) return false;
    const age = ageFromBirthDate(isoDate, new Date());
    return Number.isFinite(age) && age >= 18;
}

function validateEmployeePayload(data) {
    const errors = {};
    if (!lettersOnlyName(data.firstName)) errors.firstName = "Min 3 letters, letters only.";
    if (!lettersOnlyName(data.lastName)) errors.lastName = "Min 3 letters, letters only.";
    if (!dobValidAndAdult(data.birthDate))
        errors.birthDate = "Valid date required, employee must be 18+.";
    if (!POSITIONS.includes(data.position)) errors.position = "Select a valid position.";
    if (!validMoney2(data.salary)) errors.salary = "Positive amount with up to 2 decimals.";
    return errors;
}

function validateProjectPayload(data) {
    const errors = {};
    if (!alphanumericField(data.projectName, 3))
        errors.projectName = "Min 3 characters, alphanumeric (spaces allowed).";
    if (!alphanumericField(data.companyName, 2))
        errors.companyName = "Min 2 characters, alphanumeric (spaces allowed).";
    if (!validMoney2(data.budget)) errors.budget = "Positive amount with up to 2 decimals.";
    if (!validIntCapacity(Number(data.capacity)))
        errors.capacity = "Integer capacity, minimum 1.";
    return errors;
}

/** ---- Employees / projects CRUD ---- */

function addEmployee(raw) {
    const data = {
        firstName: String(raw.firstName || "").trim(),
        lastName: String(raw.lastName || "").trim(),
        birthDate: raw.birthDate,
        position: raw.position,
        salary: Number(raw.salary),
    };
    const err = validateEmployeePayload(data);
    if (Object.keys(err).length) return { ok: false, errors: err };

    const current = getCurrentMonthData();
    const emp = {
        id: `emp_${Date.now()}_${Math.floor(Math.random() * 1e6)}`,
        firstName: data.firstName,
        lastName: data.lastName,
        birthDate: data.birthDate,
        position: data.position,
        salary: data.salary,
        vacationDays: [],
        assignments: [],
    };
    current.employees.push(emp);
    saveAndRefresh();
    return { ok: true, employee: emp };
}

function addProject(raw) {
    const data = {
        companyName: String(raw.companyName || "").trim(),
        projectName: String(raw.projectName || "").trim(),
        budget: Number(raw.budget),
        capacity: Number(raw.capacity),
    };
    const err = validateProjectPayload(data);
    if (Object.keys(err).length) return { ok: false, errors: err };

    const current = getCurrentMonthData();
    const proj = {
        id: `proj_${Date.now()}_${Math.floor(Math.random() * 1e6)}`,
        companyName: data.companyName,
        projectName: data.projectName,
        budget: data.budget,
        capacity: Math.trunc(data.capacity),
    };
    current.projects.push(proj);
    saveAndRefresh();
    return { ok: true, project: proj };
}

function deleteEmployee(employeeId) {
    const current = getCurrentMonthData();
    current.employees = current.employees.filter((e) => e.id !== employeeId);
    saveAndRefresh();
}

function fixStaleAssignments(current) {
    const ids = new Set(current.projects.map((p) => p.id));
    current.employees.forEach((emp) => {
        emp.assignments = (emp.assignments || []).filter((a) => ids.has(a.projectId));
    });
}

function deleteProject(projectId) {
    const current = getCurrentMonthData();
    current.projects = current.projects.filter((p) => p.id !== projectId);
    current.employees.forEach((emp) => {
        emp.assignments = (emp.assignments || []).filter((a) => a.projectId !== projectId);
    });
    saveAndRefresh();
}

function updateEmployeeField(employeeId, patch) {
    const current = getCurrentMonthData();
    const emp = current.employees.find((e) => e.id === employeeId);
    if (!emp) return;
    if (patch.position !== undefined) {
        if (POSITIONS.includes(patch.position)) emp.position = patch.position;
    }
    if (patch.salary !== undefined) {
        const n = Number(patch.salary);
        if (Number.isFinite(n) && n > 0 && validMoney2(patch.salary)) emp.salary = n;
    }
    saveAndRefresh();
}

function assignEmployee(employeeId, projectId, capacity, fit, options) {
    const current = getCurrentMonthData();
    const emp = current.employees.find((e) => e.id === employeeId);
    const proj = current.projects.find((p) => p.id === projectId);
    if (!emp || !proj) return { ok: false, error: "Not found." };
    const tol = options && options.tolerance ? options.tolerance : 1e-6;
    const nextCap = typeof capacity === "number" ? capacity : Number(capacity);
    const nextFit = typeof fit === "number" ? fit : Number(fit);

    let existing = emp.assignments.findIndex((a) => a.projectId === projectId);
    const prevAssigned = totalAssignedCapacity(emp);
    const prevContribution =
        existing >= 0 ? emp.assignments[existing].capacity : 0;

    const newTotalAssigned = prevAssigned - prevContribution + nextCap;

    if (newTotalAssigned - 1.5 > tol) return { ok: false, error: "Employee capacity cannot exceed 1.5." };
    if (nextFit < 0 || nextFit > 1 || nextCap < 0 || nextCap > 1.5)
        return { ok: false, error: "Invalid capacity or fit." };

    const entry = {
        projectId,
        capacity: Math.round(nextCap * 100) / 100,
        fit: Math.round(nextFit * 100) / 100,
    };
    if (existing >= 0) emp.assignments[existing] = entry;
    else emp.assignments.push(entry);
    saveAndRefresh();
    return { ok: true };
}

function unassignEmployeeProject(employeeId, projectId) {
    const current = getCurrentMonthData();
    const emp = current.employees.find((e) => e.id === employeeId);
    if (!emp) return;
    emp.assignments = (emp.assignments || []).filter((a) => a.projectId !== projectId);
    saveAndRefresh();
}

function setVacationDays(employeeId, vacationDays) {
    const current = getCurrentMonthData();
    const emp = current.employees.find((e) => e.id === employeeId);
    if (!emp) return;
    const dim = getDaysInMonth(App.currentYear, App.currentMonth);
    const uniq = [...new Set((vacationDays || []).map(Number).filter((d) => d >= 1 && d <= dim))].sort(
        (a, b) => a - b
    );
    emp.vacationDays = uniq;
    saveAndRefresh();
}

function seedMonthFrom(sourceKey) {
    const key = getCurrentPeriodKey();
    const src = App.monthlyData[sourceKey];
    if (!src || sourceKey === key) return;
    const cloned = deepClone(src);
    cloned.employees.forEach((e) => {
        e.vacationDays = [];
    });
    fixStaleAssignments(cloned);
    App.monthlyData[key] = cloned;
    saveAndRefresh();
}

function toggleSort(view, columnKey) {
    if (view === "projects") {
        cycleSort(App.projectSort, columnKey);
    } else {
        cycleSort(App.employeeSort, columnKey);
    }
    saveAndRefresh();
}

function cycleSort(stateObj, columnKey) {
    if (stateObj.key !== columnKey) {
        stateObj.key = columnKey;
        stateObj.dir = "asc";
        return;
    }
    if (stateObj.dir === "asc") stateObj.dir = "desc";
    else {
        stateObj.key = null;
        stateObj.dir = null;
    }
}

/** ---- Initialization ---- */

function initAppData() {
    App.monthlyData = loadData();
    const defaults = defaultPeriod();
    App.currentMonth = defaults.month;
    App.currentYear = defaults.year;

    const msel = document.getElementById("month-select");
    msel.innerHTML = "";
    MONTH_NAMES.forEach((name, idx) => {
        const opt = document.createElement("option");
        opt.value = String(idx);
        opt.textContent = name;
        msel.appendChild(opt);
    });

    const ysel = document.getElementById("year-select");
    ysel.innerHTML = "";
    for (let y = 2025; y <= 2027; y++) {
        const opt = document.createElement("option");
        opt.value = String(y);
        opt.textContent = String(y);
        ysel.appendChild(opt);
    }
}

document.addEventListener("DOMContentLoaded", () => {
    initAppData();

    document.getElementById("month-select").value = String(App.currentMonth);
    document.getElementById("year-select").value = String(App.currentYear);

    document.getElementById("month-select").addEventListener("change", (ev) => {
        App.currentMonth = Number(ev.target.value);
        saveAndRefresh();
    });
    document.getElementById("year-select").addEventListener("change", (ev) => {
        App.currentYear = Number(ev.target.value);
        saveAndRefresh();
    });

    if (typeof window.bootstrapUI === "function") window.bootstrapUI();
});
