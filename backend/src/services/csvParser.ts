export interface ParsedTransaction {
  date: Date;
  description: string;
  amount: number;
  balance: number;
}

export interface CSVParseResult {
  transactions: ParsedTransaction[];
  errors: Array<{ row: number; error: string }>;
}

/**
 * Parse a number string with comma thousands separator and decimal point
 * Examples: "5,000.00" => 5000.00, "-1,234.56" => -1234.56
 */
function parseNumber(value: string): number {
  // Remove commas (thousands separator)
  const cleaned = value.replace(/,/g, '');
  const parsed = parseFloat(cleaned);
  
  if (isNaN(parsed)) {
    throw new Error(`Invalid number format: ${value}`);
  }
  
  return parsed;
}

/**
 * Parse a date string in YYYY-MM-DD format
 */
function parseDate(value: string): Date {
  const date = new Date(value);
  
  if (isNaN(date.getTime())) {
    throw new Error(`Invalid date format: ${value}`);
  }
  
  return date;
}

/**
 * Parse CSV content with fixed format: Date, Description, Amount, Balance
 * First row is assumed to be header and is skipped
 */
export function parseCSV(csvContent: string): CSVParseResult {
  const lines = csvContent.split(/\r?\n/).filter(line => line.trim());
  const transactions: ParsedTransaction[] = [];
  const errors: Array<{ row: number; error: string }> = [];
  
  // Skip header row (index 0)
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    
    try {
      // Split by comma, but handle quoted fields that might contain commas
      const fields = parseCSVLine(line);
      
      if (fields.length < 4) {
        throw new Error(`Expected 4 columns, got ${fields.length}`);
      }
      
      const date = parseDate(fields[0].trim());
      const description = fields[1].trim();
      const amount = parseNumber(fields[2].trim());
      const balance = parseNumber(fields[3].trim());
      
      transactions.push({
        date,
        description,
        amount,
        balance,
      });
    } catch (error) {
      errors.push({
        row: i + 1, // 1-indexed for user display
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }
  
  return { transactions, errors };
}

/**
 * Parse a CSV line handling quoted fields
 */
function parseCSVLine(line: string): string[] {
  const fields: string[] = [];
  let currentField = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      fields.push(currentField);
      currentField = '';
    } else {
      currentField += char;
    }
  }
  
  // Push the last field
  fields.push(currentField);
  
  return fields;
}
