// Quick test to check Airtable connection and stored data

// The stored data would be in browser localStorage, but let's see what we can determine from the code
const baseId = 'appPhgoMA37G7JlJq';
const workoutsTable = 'tblQHRYn2pE4MUVfU';

// Check if we have any environment variables for PAT
const envPat = process.env.AIRTABLE_PAT || process.env.PAT;

console.log('Airtable Configuration Analysis:');
console.log('================================');
console.log('Base ID:', baseId);
console.log('Workouts Table:', workoutsTable);
console.log('Environment PAT found:', !!envPat);
console.log('');

// Test connection if PAT is available
if (envPat) {
  console.log('Testing Airtable connection...');
  const testConnection = async () => {
    try {
      const response = await fetch(`https://api.airtable.com/v0/${baseId}/${workoutsTable}?maxRecords=1`, {
        headers: {
          'Authorization': `Bearer ${envPat}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        console.log('✅ Connection successful!');
        console.log('Records found:', data.records.length);
        if (data.records.length > 0) {
          console.log('Latest record date:', data.records[0].fields.Date || data.records[0].fields['fldpAkXuUJ1cgOB70']);
        }
      } else {
        console.log('❌ Connection failed:', response.status, await response.text());
      }
    } catch (error) {
      console.log('❌ Connection error:', error.message);
    }
  };
  testConnection();
} else {
  console.log('❌ No PAT found in environment variables');
  console.log('   You need to configure the PAT in the app settings');
  console.log('   or set AIRTABLE_PAT environment variable');
}

console.log('');
console.log('Next steps to debug:');
console.log('1. Check if PAT is configured in browser localStorage');
console.log('2. Check browser console for sync errors');
console.log('3. Verify network requests in DevTools');
console.log('4. Check if workout completion triggers sync');