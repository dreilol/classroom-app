import { Document, Packer, Paragraph, Table, TableRow, TableCell, TextRun, WidthType, PageBreak } from "docx";
import { saveAs } from "file-saver";

export async function downloadMultipleDaysDocx({
  subjectName,
  dates,
  allAttendance,
  allRecitation,
  allNotes,
  students
}: {
  subjectName: string;
  dates: string[];
  allAttendance: any[];
  allRecitation: any[];
  allNotes: any[];
  students: any[];
}) {
  const children: any[] = [];

  children.push(
    new Paragraph({
      children: [
        new TextRun({ text: `Daily Logs: ${subjectName}`, bold: true, size: 36 }),
      ],
      spacing: { after: 400 },
    })
  );

  dates.forEach((date, index) => {
    const dayAtt = allAttendance.filter(a => a.date === date);
    const dayRec = allRecitation.filter(r => r.date === date);
    const dayNote = allNotes.find(n => n.date === date);

    const present = dayAtt.filter(a => a.status === 'P').length;
    const absent = dayAtt.filter(a => a.status === 'A').length;
    const late = dayAtt.filter(a => a.status === 'L').length;

    const attDetails = dayAtt.map(a => {
      const student = students.find(s => s.id === a.student_id);
      const statusText = a.status === 'P' ? 'Present' : a.status === 'A' ? 'Absent' : 'Late';
      return { name: student?.name || "Unknown Student", status: statusText, rawStatus: a.status };
    }).sort((a, b) => a.name.localeCompare(b.name));

    const recDetails = dayRec.map(r => {
      const student = students.find(s => s.id === r.student_id);
      return { name: student?.name || "Unknown Student", count: r.times_called };
    }).sort((a, b) => b.count - a.count);

    children.push(
      new Paragraph({
        children: [
          new TextRun({ text: `Date: `, bold: true, size: 28 }),
          new TextRun({ text: new Date(date).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }), size: 28 }),
        ],
        spacing: { before: index === 0 ? 0 : 400, after: 200 },
      })
    );

    children.push(
      new Paragraph({ text: `Attendance Summary: Present (${present}) | Absent (${absent}) | Late (${late})`, spacing: { after: 200 } })
    );

  
    if (attDetails.length > 0) {
      const attRows = [
        new TableRow({
          children: [
            // FIXED HEADER
            new TableCell({ 
              children: [
                new Paragraph({ children: [new TextRun({ text: "Student Name", bold: true })] })
              ] 
            }),
            // FIXED HEADER
            new TableCell({ 
              children: [
                new Paragraph({ children: [new TextRun({ text: "Status", bold: true })] })
              ] 
            }),
          ],
        }),
        ...attDetails.map(a => {
          let cellColor = "FFFFFF";
          let textColor = "000000";

          if (a.rawStatus === 'A') {
            cellColor = "FECDD3";
            textColor = "9F1239";
          } else if (a.rawStatus === 'P') {
            cellColor = "D1FAE5";
            textColor = "065F46";
          } else if (a.rawStatus === 'L') {
            cellColor = "FEF3C7";
            textColor = "92400E";
          }

          return new TableRow({
            children: [
              new TableCell({ children: [new Paragraph(a.name)] }),
              new TableCell({ 
                shading: { fill: cellColor },
                children: [
                  new Paragraph({ 
                    children: [new TextRun({ text: a.status, color: textColor, bold: true })] 
                  })
                ] 
              }),
            ],
          });
        })
      ];
      children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: attRows }));
    }

    if (recDetails.length > 0) {
      children.push(new Paragraph({ text: "Recitation Log", heading: "Heading2", spacing: { before: 400, after: 100 } }));
      
      const recRows = [
        new TableRow({
          children: [
            // FIXED HEADER
            new TableCell({ 
              children: [
                new Paragraph({ children: [new TextRun({ text: "Student Name", bold: true })] })
              ] 
            }),
            // FIXED HEADER
            new TableCell({ 
              children: [
                new Paragraph({ children: [new TextRun({ text: "Times Called", bold: true })] })
              ] 
            }),
          ],
        }),
        ...recDetails.map(r => new TableRow({
          children: [
            new TableCell({ children: [new Paragraph(r.name)] }),
            new TableCell({ children: [new Paragraph(r.count.toString())] }),
          ],
        }))
      ];

      children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: recRows }));
    }

    if (dayNote && dayNote.notes) {
      children.push(
        new Paragraph({ text: "Class Notes", heading: "Heading2", spacing: { before: 400, after: 100 } }),
        new Paragraph({ text: dayNote.notes, spacing: { after: 200 } })
      );
    }

    if (index < dates.length - 1) {
      children.push(new Paragraph({ children: [new PageBreak()] }));
    }
  });

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `${subjectName.replace(/\s+/g, '_')}_Logs.docx`);
}