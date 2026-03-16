document.addEventListener('DOMContentLoaded', () => {

    // The public Google Sheet CSV export URL
    const CSV_URL = 'https://docs.google.com/spreadsheets/d/1fUfAqMpGk0lf1qo9RGrn2SkEmOJ7DdzZZffr_MjT5cw/export?format=csv&gid=769594380';
    
    // Set current date
    const dateOptions = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('currentDate').innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
        ${new Date().toLocaleDateString('en-US', dateOptions)}
    `;

    // Global variables to hold data and charts
    let dashboardData = [];
    let phaseChartInstance = null;
    let statusChartInstance = null;

    // Fetch and parse the CSV
    Papa.parse(CSV_URL, {
        download: true,
        header: true,
        skipEmptyLines: true,
        complete: function(results) {
            processData(results.data);
            initializeDashboard();
        },
        error: function(err) {
            console.error("Error fetching or parsing CSV:", err);
            document.getElementById('tableBody').innerHTML = '<tr><td colspan="5">Error loading live data from Google Sheets.</td></tr>';
        }
    });

    function processData(rawData) {
        dashboardData = [];

        rawData.forEach((row, index) => {
            // Mapping specific columns based on the CSV headers
            // Ensure we handle empty values robustly
            const activity = row["Overall Activity "] || row["Overall Activity"] || `Unnamed Activity ${index}`;
            const remarks = row["Remarks "] || row["Remarks"] || "";
            const responsibility = row["Function Responsibility "] || row["Function Responsibility"] || "Unassigned";
            const phaseRaw = row["CGO Master Timeline"] || "Uncategorized";
            
            // Normalize phase (e.g., 'Phase 1', 'Phase 2')
            let phase = phaseRaw.trim();
            if(!phase.startsWith('Phase') && phase !== 'Uncategorized') {
                phase = 'Other'; 
            }

            // A simple heuristic for timelines based on the CSV structure
            const timeline = row["Dec to March "] || row["Dec to March"] || "Continuation";
            
            // Auto-determine status based on timeline text or logic (Adjustable)
            let status = "Pending";
            const timelineLower = timeline.toLowerCase();
            if (timelineLower.includes('continuation')) status = "Ongoing";
            if (timelineLower.includes('jan') && new Date().getMonth() > 0) status = "In Progress"; 
            if (timelineLower.includes('dec') && new Date().getFullYear() >= 2026) status = "Completed";

            // Only add if it's a real activity row (filtering out header sub-rows)
            if(activity.length > 5 && activity !== "Overall Activity") {
                dashboardData.push({
                    activity: activity.trim(),
                    remarks: remarks.trim(),
                    functionResponsibility: responsibility.trim(),
                    phase: phase,
                    timeline: timeline.trim(),
                    status: status
                });
            }
        });
    }

    function calculateMetrics() {
        const totalActivities = dashboardData.length;
        
        const phaseDistribution = dashboardData.reduce((acc, curr) => {
            acc[curr.phase] = (acc[curr.phase] || 0) + 1;
            return acc;
        }, {});
        
        const statusDistribution = dashboardData.reduce((acc, curr) => {
            acc[curr.status] = (acc[curr.status] || 0) + 1;
            return acc;
        }, {});

        return { totalActivities, phaseDistribution, statusDistribution };
    }

    function initializeDashboard() {
        const metrics = calculateMetrics();

        // Populate Metrics UI
        document.getElementById('metric-total').innerText = metrics.totalActivities;
        
        const completedCount = metrics.statusDistribution['Completed'] || 0;
        document.getElementById('metric-completed').innerText = completedCount;
        
        const ongoingCount = (metrics.statusDistribution['Ongoing'] || 0) + (metrics.statusDistribution['In Progress'] || 0);
        document.getElementById('metric-ongoing').innerText = ongoingCount;

        // Render Initial Table
        renderTable(dashboardData);

        // Render Charts
        renderCharts(metrics);
        
        // Setup filtering listeners if not already set
        document.getElementById('searchInput').addEventListener('input', filterData);
        document.getElementById('phaseFilter').addEventListener('change', filterData);
    }

    function renderTable(data) {
        const tableBody = document.getElementById('tableBody');
        tableBody.innerHTML = '';
        
        if(data.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="5" style="text-align:center;">No activities found.</td></tr>';
            return;
        }

        data.forEach(item => {
            const tr = document.createElement('tr');
            
            // Status styling
            let statusClass = 'pending';
            if (item.status === 'Completed') statusClass = 'completed';
            if (item.status === 'Ongoing' || item.status === 'In Progress') statusClass = 'ongoing';

            tr.innerHTML = `
                <td class="td-activity">
                    <div class="activity-title">${item.activity}</div>
                    ${item.remarks ? `<div class="activity-remarks">${item.remarks}</div>` : ''}
                </td>
                <td>${item.functionResponsibility}</td>
                <td><span class="phase-badge">${item.phase}</span></td>
                <td>${item.timeline}</td>
                <td><span class="status-badge ${statusClass}">${item.status}</span></td>
            `;
            tableBody.appendChild(tr);
        });
    }

    const filterData = () => {
        const searchInput = document.getElementById('searchInput');
        const phaseFilter = document.getElementById('phaseFilter');
        
        const searchTerm = searchInput.value.toLowerCase();
        const phaseTerm = phaseFilter.value;

        const filtered = dashboardData.filter(item => {
            const matchesSearch = item.activity.toLowerCase().includes(searchTerm) || 
                                  item.functionResponsibility.toLowerCase().includes(searchTerm);
            
            const matchesPhase = phaseTerm === 'all' || item.phase.includes(phaseTerm);
            
            return matchesSearch && matchesPhase;
        });

        renderTable(filtered);
    };

    function renderCharts(metrics) {
        // Common Chart Config
        Chart.defaults.color = '#94A3B8';
        Chart.defaults.font.family = "'Outfit', sans-serif";
        
        const phaseCtx = document.getElementById('phaseChart').getContext('2d');
        const statusCtx = document.getElementById('statusChart').getContext('2d');

        if(phaseChartInstance) phaseChartInstance.destroy();
        if(statusChartInstance) statusChartInstance.destroy();

        // Phase Chart (Doughnut)
        phaseChartInstance = new Chart(phaseCtx, {
            type: 'doughnut',
            data: {
                labels: Object.keys(metrics.phaseDistribution),
                datasets: [{
                    data: Object.values(metrics.phaseDistribution),
                    backgroundColor: [
                        'rgba(59, 130, 246, 0.8)',
                        'rgba(16, 185, 129, 0.8)',
                        'rgba(245, 158, 11, 0.8)',
                        'rgba(139, 92, 246, 0.8)',
                        'rgba(239, 68, 68, 0.8)'
                    ],
                    borderWidth: 0,
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'bottom' }
                },
                cutout: '70%'
            }
        });

        // Status Chart (Bar)
        statusChartInstance = new Chart(statusCtx, {
            type: 'bar',
            data: {
                labels: Object.keys(metrics.statusDistribution),
                datasets: [{
                    label: 'Activities count',
                    data: Object.values(metrics.statusDistribution),
                    backgroundColor: [
                        'rgba(245, 158, 11, 0.6)',  // Pending
                        'rgba(59, 130, 246, 0.6)',  // In Progress
                        'rgba(59, 130, 246, 0.6)',  // Ongoing
                        'rgba(16, 185, 129, 0.6)'   // Completed
                    ],
                    borderRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: { color: 'rgba(255, 255, 255, 0.05)' }
                    },
                    x: {
                        grid: { display: false }
                    }
                }
            }
        });
    }
});
