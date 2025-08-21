import type { PerformanceDetail, PerformanceHistoryItem } from '../components/dashboard/types';

// PDF Generation using jsPDF
export const generatePDFReport = async (performance: PerformanceDetail): Promise<Blob> => {
  // Dynamic import to avoid SSR issues
  const { jsPDF } = await import('jspdf');
  
  const doc = new jsPDF();
  
  // Add title
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text('Performance Report', 20, 20);
  
  // Add performance date
  doc.setFontSize(12);
  doc.setFont('helvetica', 'normal');
  const date = new Date(performance.date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
  doc.text(`Date: ${date}`, 20, 35);
  
  // Add venue information
  doc.text(`Venue: ${performance.venue}`, 20, 45);
  doc.text(`Country: ${performance.country}`, 20, 55);
  
  // Add financial information
  const currency = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: performance.currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(performance.gross_ticket_sales);
  doc.text(`Gross Ticket Sales: ${currency}`, 20, 65);
  
  // Add performance stats
  doc.text(`Works Performed: ${performance.songs.length}`, 20, 75);
  doc.text(`Estimated Duration: ~${performance.songs.length * 3} minutes`, 20, 85);
  
  // Add songs list
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('Songs Performed:', 20, 105);
  
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  
  let yPosition = 115;
  performance.songs.forEach((song, index) => {
    if (yPosition > 250) {
      doc.addPage();
      yPosition = 20;
    }
    
    doc.text(`${index + 1}. ${song.title}`, 25, yPosition);
    doc.text(`   Artist: ${song.artist}`, 30, yPosition + 5);
    if (song.iswc_code) {
      doc.text(`   ISWC: ${song.iswc_code}`, 30, yPosition + 10);
    }
    if (song.song_split_percentage) {
      doc.text(`   Split: ${song.song_split_percentage}%`, 30, yPosition + 15);
    }
    if (song.rightsholder_name) {
      doc.text(`   Rightsholder: ${song.rightsholder_name}`, 30, yPosition + 20);
    }
    
    yPosition += 30;
  });
  
  // Add footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.text(`Page ${i} of ${pageCount}`, 20, 280);
    doc.text(`Generated on ${new Date().toLocaleDateString()}`, 120, 280);
  }
  
  return doc.output('blob');
};

// CSV Generation
export const generateCSVReport = (performance: PerformanceDetail): string => {
  const headers = [
    'Song Number',
    'Title',
    'Artist',
    'ISWC Code',
    'Song Split %',
    'Rightsholder Name'
  ];
  
  const rows = performance.songs.map((song, index) => [
    index + 1,
    song.title,
    song.artist,
    song.iswc_code || '',
    song.song_split_percentage || '',
    song.rightsholder_name || ''
  ]);
  
  // Add performance metadata
  const metadata = [
    ['Performance Date', new Date(performance.date).toLocaleDateString()],
    ['Venue', performance.venue],
    ['Country', performance.country],
    ['Gross Ticket Sales', new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: performance.currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(performance.gross_ticket_sales)],
    ['Works Performed', performance.songs.length.toString()],
    ['Estimated Duration (minutes)', (performance.songs.length * 3).toString()],
    ['', ''], // Empty row for spacing
    ...headers.map(header => [header, '']), // Headers row
    ...rows
  ];
  
  // Properly escape CSV values to handle commas, quotes, and special characters
  const escapeCSVValue = (value: string | number) => {
    const stringValue = String(value);
    if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
      return `"${stringValue.replace(/"/g, '""')}"`;
    }
    return stringValue;
  };
  
  // Convert to CSV format with proper escaping
  const csvContent = metadata
    .map(row => row.map(cell => escapeCSVValue(cell)).join(','))
    .join('\n');
  
  return csvContent;
};

// Download file utility
export const downloadFile = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

// Export performance as PDF
export const exportPerformanceAsPDF = async (performance: PerformanceDetail) => {
  try {
    const blob = await generatePDFReport(performance);
    const date = new Date(performance.date).toISOString().split('T')[0];
    const filename = `performance-report-${date}-${performance.venue.replace(/[^a-zA-Z0-9]/g, '-')}.pdf`;
    downloadFile(blob, filename);
  } catch (error) {
    console.error('Failed to generate PDF:', error);
    throw new Error('Failed to generate PDF report');
  }
};

// Export performance as CSV
export const exportPerformanceAsCSV = (performance: PerformanceDetail) => {
  try {
    const csvContent = generateCSVReport(performance);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const date = new Date(performance.date).toISOString().split('T')[0];
    const filename = `performance-report-${date}-${performance.venue.replace(/[^a-zA-Z0-9]/g, '-')}.csv`;
    downloadFile(blob, filename);
  } catch (error) {
    console.error('Failed to generate CSV:', error);
    throw new Error('Failed to generate CSV report');
  }
};

// Export multiple performances as CSV
export const exportMultiplePerformancesAsCSV = (performances: PerformanceHistoryItem[]) => {
  try {
    const headers = [
      'Date',
      'Venue',
      'Country',
      'Gross Ticket Sales',
      'Currency',
      'Works Performed'
    ];
    
    const rows = performances.map(performance => [
      new Date(performance.date).toLocaleDateString(),
      performance.venue,
      performance.country,
      new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: performance.currency,
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      }).format(performance.gross_ticket_sales),
      performance.currency,
      performance.works_performed.toString()
    ]);
    
    // Properly escape CSV values to handle commas, quotes, and special characters
    const escapeCSVValue = (value: string) => {
      if (value.includes(',') || value.includes('"') || value.includes('\n')) {
        return `"${value.replace(/"/g, '""')}"`;
      }
      return value;
    };
    
    const csvContent = [
      headers.map(escapeCSVValue).join(','),
      ...rows.map(row => row.map(escapeCSVValue).join(','))
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const filename = `performance-history-${new Date().toISOString().split('T')[0]}.csv`;
    downloadFile(blob, filename);
  } catch (error) {
    console.error('Failed to generate CSV:', error);
    throw new Error('Failed to generate CSV report');
  }
};
