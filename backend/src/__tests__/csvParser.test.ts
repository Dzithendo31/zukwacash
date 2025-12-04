import { parseCSV } from '../services/csvParser';

describe('CSV Parser', () => {
  it('should parse valid CSV with standard format', () => {
    const csv = `Date,Description,Amount,Balance
2024-01-15,Grocery Store,-150.50,5000.00
2024-01-16,Salary,5000.00,10000.00
2024-01-17,"Payment, with comma",-1,234.56,8765.44`;
    
    const result = parseCSV(csv);
    
    expect(result.transactions).toHaveLength(3);
    expect(result.errors).toHaveLength(0);
    
    expect(result.transactions[0]).toEqual({
      date: new Date('2024-01-15'),
      description: 'Grocery Store',
      amount: -150.50,
      balance: 5000.00,
    });
    
    expect(result.transactions[1].amount).toBe(5000.00);
    expect(result.transactions[2].amount).toBe(-1234.56);
  });
  
  it('should handle comma thousands separator', () => {
    const csv = `Date,Description,Amount,Balance
2024-01-15,Large payment,-5,000.00,10000.00`;
    
    const result = parseCSV(csv);
    
    expect(result.transactions[0].amount).toBe(-5000.00);
  });
  
  it('should skip header row', () => {
    const csv = `Date,Description,Amount,Balance
2024-01-15,Test,-100.00,900.00`;
    
    const result = parseCSV(csv);
    
    expect(result.transactions).toHaveLength(1);
    expect(result.transactions[0].description).toBe('Test');
  });
  
  it('should handle invalid date format', () => {
    const csv = `Date,Description,Amount,Balance
invalid-date,Test,-100.00,900.00`;
    
    const result = parseCSV(csv);
    
    expect(result.transactions).toHaveLength(0);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].row).toBe(2);
  });
  
  it('should handle invalid number format', () => {
    const csv = `Date,Description,Amount,Balance
2024-01-15,Test,not-a-number,900.00`;
    
    const result = parseCSV(csv);
    
    expect(result.transactions).toHaveLength(0);
    expect(result.errors).toHaveLength(1);
  });
  
  it('should handle quoted fields with commas', () => {
    const csv = `Date,Description,Amount,Balance
2024-01-15,"Description, with comma",-100.00,900.00`;
    
    const result = parseCSV(csv);
    
    expect(result.transactions[0].description).toBe('Description, with comma');
  });
});
