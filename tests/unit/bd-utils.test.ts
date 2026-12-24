import { describe, expect, it } from 'vitest';
import { parseBdNidText } from '../../src/tools/bd/bd-nid-reader';
import {
  calculateSscHscGpa,
  calculateUniversityCgpa,
} from '../../src/tools/utils/gpa-cgpa-calculator';

describe('Bangladesh NID Field Parser (parseBdNidText)', () => {
  it('extracts Smart Card (10-digit) fields with Bangla and English lines', () => {
    const text = `Government of the People's Republic of Bangladesh
National ID Card / জাতীয় পরিচয়পত্র
নাম: মোঃ ইব্রাহিম খলিল
Name: MD IBRAHIM KHALIL
পিতা: মোঃ আব্দুল করিম
মাতা: রহিমা বেগম
Date of Birth: 15 Aug 1996
ID NO: 552 341 9087`;

    const parsed = parseBdNidText(text);
    expect(parsed.nidNumber).toBe('5523419087');
    expect(parsed.nidType).toBe('Smart Card (10-digit)');
    expect(parsed.nameEnglish).toBe('MD IBRAHIM KHALIL');
    expect(parsed.nameBangla).toBe('মোঃ ইব্রাহিম খলিল');
    expect(parsed.fatherName).toBe('মোঃ আব্দুল করিম');
    expect(parsed.motherName).toBe('রহিমা বেগম');
    expect(parsed.dateOfBirth).toBe('15 Aug 1996');
  });

  it('extracts Old 13-digit and 17-digit NID numbers including Bangla numerals', () => {
    const old13 = parseBdNidText(`Name: KARIM UDDIN
Father: RAHIM UDDIN
Mother: SALMA BEGUM
Date of Birth: 01 Jan 1985
NID No: ২৬৯৫৪৩২১০৯৮৭৬`);
    expect(old13.nidNumber).toBe('2695432109876');
    expect(old13.nidType).toBe('Old NID (13-digit)');

    const old17 = parseBdNidText(`Name: FATEMA AKTER
Date of Birth: 20 May 1990
National ID: 19902695432109876`);
    expect(old17.nidNumber).toBe('19902695432109876');
    expect(old17.nidType).toBe('Old NID (17-digit)');
  });
});

describe('BD SSC/HSC GPA & University CGPA Calculator', () => {
  it('applies 4th optional subject > 2.00 bonus and caps GPA at 5.00', () => {
    // 6 compulsory: sum = 5+5+5+4+5+4 = 28; optional = 5.0 => bonus = 3.0; (28+3)/6 = 5.166 => capped at 5.00
    const golden = calculateSscHscGpa([
      { name: 'Bangla', gradePoint: 5.0 },
      { name: 'English', gradePoint: 5.0 },
      { name: 'ICT', gradePoint: 5.0 },
      { name: 'Physics', gradePoint: 4.0 },
      { name: 'Chemistry', gradePoint: 5.0 },
      { name: 'Higher Math', gradePoint: 4.0 },
      { name: 'Biology', gradePoint: 5.0, isOptional: true },
    ]);
    expect(golden.passed).toBe(true);
    expect(golden.bonusPoints).toBe(3.0);
    expect(golden.gpa).toBe(5.0);
    expect(golden.letterGrade).toBe('A+');

    // Optional <= 2.00 gives 0 bonus
    const noBonus = calculateSscHscGpa([
      { name: 'Bangla', gradePoint: 4.0 },
      { name: 'English', gradePoint: 4.0 },
      { name: 'Biology', gradePoint: 2.0, isOptional: true },
    ]);
    expect(noBonus.passed).toBe(true);
    expect(noBonus.bonusPoints).toBe(0);
    expect(noBonus.gpa).toBe(4.0);
  });

  it('fails overall GPA (0.00 / F) when any compulsory subject has grade point 0 (F)', () => {
    const failed = calculateSscHscGpa([
      { name: 'Bangla', gradePoint: 5.0 },
      { name: 'English', gradePoint: 0.0 },
      { name: 'Biology', gradePoint: 5.0, isOptional: true },
    ]);
    expect(failed.passed).toBe(false);
    expect(failed.gpa).toBe(0);
    expect(failed.letterGrade).toBe('F');
  });

  it('calculates weighted University CGPA on 4.00 scale across semesters', () => {
    const res = calculateUniversityCgpa([
      {
        name: 'Semester 1',
        courses: [
          { credits: 3, gradePoint: 4.0 },
          { credits: 3, gradePoint: 3.5 },
        ],
      },
      {
        name: 'Semester 2',
        courses: [{ credits: 4, gradePoint: 3.75 }],
      },
    ]);
    // (3*4.0 + 3*3.5 + 4*3.75) / 10 = (12 + 10.5 + 15) / 10 = 3.75
    expect(res.totalCredits).toBe(10);
    expect(res.totalQualityPoints).toBe(37.5);
    expect(res.cgpa).toBe(3.75);
    expect(res.semesterGpas[0].gpa).toBe(3.75);
  });
});
