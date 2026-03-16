document.addEventListener('DOMContentLoaded', () => {
    
    // Set current date
    const dateOptions = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('currentDate').innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
        ${new Date().toLocaleDateString('en-US', dateOptions)}
    `;

    // Populate Metrics
    document.getElementById('metric-total').innerText = window.metrics.totalActivities;
    
    const completedCount = window.metrics.statusDistribution['Completed'] || 0;
    document.getElementById('metric-completed').innerText = completedCount;
    
    const ongoingCount = (window.metrics.statusDistribution['Ongoing'] || 0) + (window.metrics.statusDistribution['In Progress'] || 0);
    document.getElementById('metric-ongoing').innerText = ongoingCount;

    // Render Table
    const tableBody = document.getElementById('tableBody');
    const renderTable = (data) => {
        tableBody.innerHTML = '';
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
    };

    // Initial render
    renderTable(window.dashboardData);

    // Filtering Logic
    const searchInput = document.getElementById('searchInput');
    const phaseFilter = document.getElementById('phaseFilter');

    const filterData = () => {
        const searchTerm = searchInput.value.toLowerCase();
        const phaseTerm = phaseFilter.value;

        const filtered = window.dashboardData.filter(item => {
            const matchesSearch = item.activity.toLowerCase().includes(searchTerm) || 
                                  item.functionResponsibility.toLowerCase().includes(searchTerm);
            const matchesPhase = phaseTerm === 'all' || item.phase === phaseTerm;
            
            return matchesSearch && matchesPhase;
        });

        renderTable(filtered);
    };

    searchInput.addEventListener('input', filterData);
    phaseFilter.addEventListener('change', filterData);

    // Common Chart Config
    Chart.defaults.color = '#94A3B8';
    Chart.defaults.font.family = "'Outfit', sans-serif";
    
    // Charts Configuration
    const phaseCtx = document.getElementById('phaseChart').getContext('2d');
    const statusCtx = document.getElementById('statusChart').getContext('2d');

    // Phase Chart (Doughnut)
    new Chart(phaseCtx, {
        type: 'doughnut',
        data: {
            labels: Object.keys(window.metrics.phaseDistribution),
            datasets: [{
                data: Object.values(window.metrics.phaseDistribution),
                backgroundColor: [
                    'rgba(59, 130, 246, 0.8)',
                    'rgba(16, 185, 129, 0.8)',
                    'rgba(245, 158, 11, 0.8)',
                    'rgba(139, 92, 246, 0.8)'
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
    new Chart(statusCtx, {
        type: 'bar',
        data: {
            labels: Object.keys(window.metrics.statusDistribution),
            datasets: [{
                label: 'Activities count',
                data: Object.values(window.metrics.statusDistribution),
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
});
