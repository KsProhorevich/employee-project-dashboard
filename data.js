const sampleData = {
    "2026-0": {
        employees: [
            {
            id: "emp_1",
            firstName: "Ivan",
            lastName: "Petrov",
            birthDate: "1995-04-12",
            position: "Middle",
            salary: 2500,
            vacationDays: [3, 4],
            assignments: [
                {
                    projectId: "proj_1",
                    capacity: 0.8,
                    fit: 0.9
                }
            ]
        },
        {
            id: "emp_2",
            firstName: "Anna",
            lastName: "Sidorova",
            birthDate: "1992-09-21",
            position: "Senior",
            salary: 3200,
            vacationDays: [],
            assignments: []
        }
    ],
    
     projects: [
            {
                id: "proj_1",
                companyName: "Google",
                projectName: "CRM System",
                budget: 12000,
                capacity: 3
            },
            {
                id: "proj_2",
                companyName: "Amazon",
                projectName: "Analytics Dashboard",
                budget: 18000,
                capacity: 4
            }
        ]
    }
};
