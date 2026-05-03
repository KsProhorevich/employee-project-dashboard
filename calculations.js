/**
 * Pure financial & calendar helpers for the dashboard (no DOM).
 */

function getDaysInMonth(year, monthIndex0) {
    return new Date(year, monthIndex0 + 1, 0).getDate();
}

function getWeekday(year, monthIndex0, day1to31) {
    return new Date(year, monthIndex0, day1to31).getDay();
}

function isWeekendDay(year, monthIndex0, day1to31) {
    const w = getWeekday(year, monthIndex0, day1to31);
    return w === 0 || w === 6;
}

function countWorkingDaysInMonth(year, monthIndex0) {
    const dim = getDaysInMonth(year, monthIndex0);
    let n = 0;
    for (let d = 1; d <= dim; d++) {
        if (!isWeekendDay(year, monthIndex0, d)) n++;
    }
    return n;
}

function countVacationWeekdays(year, monthIndex0, vacationDays) {
    if (!vacationDays || vacationDays.length === 0) return 0;
    const dim = getDaysInMonth(year, monthIndex0);
    let n = 0;
    for (const day of vacationDays) {
        const d = Number(day);
        if (!Number.isFinite(d) || d < 1 || d > dim) continue;
        if (!isWeekendDay(year, monthIndex0, d)) n++;
    }
    return n;
}

function vacationCoefficient(year, monthIndex0, vacationDays) {
    const workingDays = countWorkingDaysInMonth(year, monthIndex0);
    if (workingDays === 0) return 1;
    const vacationWorking = countVacationWeekdays(year, monthIndex0, vacationDays);
    return (workingDays - vacationWorking) / workingDays;
}

function effectiveCapacity(assignment, coefficient) {
    return assignment.capacity * assignment.fit * coefficient;
}

function totalAssignedCapacity(employee) {
    if (!employee.assignments || employee.assignments.length === 0) return 0;
    return employee.assignments.reduce((s, a) => s + a.capacity, 0);
}

function assignmentsForProject(employees, projectId) {
    const out = [];
    employees.forEach((emp) => {
        (emp.assignments || []).forEach((as) => {
            if (as.projectId === projectId) out.push({ employee: emp, assignment: as });
        });
    });
    return out;
}

function usedEffectiveCapacityOnProject(year, monthIndex0, employees, projectId, project) {
    let sum = 0;
    assignmentsForProject(employees, projectId).forEach(({ employee, assignment }) => {
        const coef = vacationCoefficient(year, monthIndex0, employee.vacationDays || []);
        sum += effectiveCapacity(assignment, coef);
    });
    return sum;
}

function projectFinancials(year, monthIndex0, employees, project) {
    const links = assignmentsForProject(employees, project.id);
    const usedEffective = links.reduce((s, { employee, assignment }) => {
        const coef = vacationCoefficient(year, monthIndex0, employee.vacationDays || []);
        return s + effectiveCapacity(assignment, coef);
    }, 0);
    const capForRev = Math.max(project.capacity || 0, usedEffective || 0);
    const revenueTotal =
        capForRev > 0 ? (project.budget || 0) * (usedEffective / capForRev) : 0;
    let costTotal = 0;
    const perEmp = {};
    links.forEach(({ employee, assignment }) => {
        const coef = vacationCoefficient(year, monthIndex0, employee.vacationDays || []);
        const eff = effectiveCapacity(assignment, coef);
        const share = capForRev > 0 ? (project.budget || 0) / capForRev : 0;
        const empRev = share * eff;
        const empCost = (employee.salary || 0) * Math.max(0.5, assignment.capacity || 0);
        costTotal += empCost;
        const profit = empRev - empCost;
        perEmp[`${employee.id}::${assignment.projectId}`] = {
            employee,
            assignment,
            coefficient: coef,
            effectiveCapacity: eff,
            revenue: empRev,
            cost: empCost,
            profit,
            vacationDays: [...(employee.vacationDays || [])].sort((a, b) => a - b),
        };
    });
    return {
        usedEffectiveCapacity: usedEffective,
        capacityForRevenue: capForRev,
        revenueTotal,
        costTotal,
        estimatedIncome: revenueTotal - costTotal,
        byAssignmentKey: perEmp,
    };
}

function assignmentFinanceKey(employeeId, assignment) {
    return `${employeeId}::${assignment.projectId}`;
}

function employeeAssignmentFinance(year, monthIndex0, employee, assignment, employees, projects) {
    const project = projects.find((p) => p.id === assignment.projectId);
    if (!project)
        return {
            coefficient: vacationCoefficient(year, monthIndex0, employee.vacationDays || []),
            effectiveCapacity: 0,
            revenue: 0,
            cost: (employee.salary || 0) * Math.max(0.5, assignment.capacity || 0),
            profit: 0,
        };
    const fin = projectFinancials(year, monthIndex0, employees, project);
    const key = assignmentFinanceKey(employee.id, assignment);
    let hit = fin.byAssignmentKey[key];
    if (!hit) {
        const coef = vacationCoefficient(year, monthIndex0, employee.vacationDays || []);
        const eff = effectiveCapacity(assignment, coef);
        const capForRev = Math.max(project.capacity || 0, fin.usedEffectiveCapacity);
        const empRev = capForRev > 0 ? ((project.budget || 0) / capForRev) * eff : 0;
        const empCost = (employee.salary || 0) * Math.max(0.5, assignment.capacity || 0);
        hit = {
            coefficient: coef,
            effectiveCapacity: eff,
            revenue: empRev,
            cost: empCost,
            profit: empRev - empCost,
            vacationDays: [...(employee.vacationDays || [])].sort((a, b) => a - b),
        };
    }
    return {
        coefficient: hit.coefficient,
        effectiveCapacity: hit.effectiveCapacity,
        revenue: hit.revenue,
        cost: hit.cost,
        profit: hit.profit,
    };
}

function employeeEstimatedPayment(year, monthIndex0, employee) {
    const assigned = totalAssignedCapacity(employee);
    if (assigned <= 0) return (employee.salary || 0) * 0.5;
    return (employee.assignments || []).reduce(
        (s, a) => s + (employee.salary || 0) * Math.max(0.5, a.capacity || 0),
        0
    );
}

function employeeProjectedIncome(year, monthIndex0, employee, employees, projects) {
    if (!employee.assignments || employee.assignments.length === 0) return 0;
    return employee.assignments.reduce((sum, a) => {
        const f = employeeAssignmentFinance(year, monthIndex0, employee, a, employees, projects);
        return sum + f.profit;
    }, 0);
}

function usedCapacityNumerator(year, monthIndex0, employees, projectId) {
    return assignmentsForProject(employees, projectId).reduce((s, { employee, assignment }) => {
        const coef = vacationCoefficient(year, monthIndex0, employee.vacationDays || []);
        return s + effectiveCapacity(assignment, coef);
    }, 0);
}

function aggregateBenchCost(employees) {
    return employees
        .filter((e) => totalAssignedCapacity(e) <= 0)
        .reduce((s, e) => s + (e.salary || 0) * 0.5, 0);
}

function totalEstimatedIncomeAcrossProjects(year, monthIndex0, employees, projects) {
    const projSum = projects.reduce((s, p) => {
        const fin = projectFinancials(year, monthIndex0, employees, p);
        return s + fin.estimatedIncome;
    }, 0);
    return projSum - aggregateBenchCost(employees);
}

function ageFromBirthDate(birthDateStr, refDate) {
    if (!birthDateStr) return NaN;
    const birth = new Date(birthDateStr + "T12:00:00");
    if (Number.isNaN(birth.getTime())) return NaN;
    const ref = refDate || new Date();
    let age = ref.getFullYear() - birth.getFullYear();
    const md = ref.getMonth() - birth.getMonth();
    if (md < 0 || (md === 0 && ref.getDate() < birth.getDate())) age--;
    return age;
}

/**
 * Vacation display ranges: DD.MM consecutive merge, weekends-only gaps merge ranges.
 */
function formatVacationRanges(year, monthIndex0, vacationDays) {
    if (!vacationDays || vacationDays.length === 0) return "";
    const dim = getDaysInMonth(year, monthIndex0);
    const sorted = [...new Set(vacationDays.map(Number))].filter((d) => d >= 1 && d <= dim).sort((a, b) => a - b);
    if (!sorted.length) return "";
    const mm = String(monthIndex0 + 1).padStart(2, "0");
    const fmt = (d) => `${String(d).padStart(2, "0")}.${mm}`;
    const canMergeChain = (a, b) => {
        let cur = new Date(year, monthIndex0, a);
        const target = new Date(year, monthIndex0, b);
        let steps = 0;
        const maxSteps = 40;
        while (cur < target && steps < maxSteps) {
            cur.setDate(cur.getDate() + 1);
            steps++;
            const dayNum = cur.getDate();
            if (cur.getMonth() !== monthIndex0) return false;
            if (dayNum === b) return true;
            if (!isWeekendDay(year, monthIndex0, dayNum) && sorted.indexOf(dayNum) === -1) return false;
        }
        return false;
    };
    const ranges = [];
    let start = sorted[0];
    let prev = sorted[0];
    for (let i = 1; i <= sorted.length; i++) {
        const next = sorted[i];
        if (next !== undefined && canMergeChain(prev, next)) {
            prev = next;
            continue;
        }
        ranges.push(start === prev ? fmt(start) : `${fmt(start)}-${fmt(prev)}`);
        start = prev = next;
    }
    return ranges.join(", ");
}
