const STORAGE_KEY = 'monthlyData';

function loadData(){
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
        return JSON.parse(saved);
    } else {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(sampleData));
        return sampleData;
    };
}

function saveData(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}