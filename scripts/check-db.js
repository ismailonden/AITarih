
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

// Manually load .env
const envPath = path.resolve(process.cwd(), '.env');
const envConfig = dotenv.parse(fs.readFileSync(envPath));

const supabaseUrl = envConfig.VITE_SUPABASE_URL;
const supabaseKey = envConfig.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error("Missing Supabase credentials in .env");
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function check() {
    console.log("Checking Supabase connection...");

    // Try to select from photos
    const { data, error } = await supabase.from('photos').select('id').limit(1);

    if (error) {
        console.error("Error connecting/querying 'photos':", error.message);
        if (error.code === '42P01') { // undefined_table
            console.log("RESULT: Tables do not exist. Schema needs to be applied.");
        } else {
            console.log("RESULT: Connection error (check URL/Key or Network).");
        }
    } else {
        console.log("RESULT: Connection successful. 'photos' table exists.");
        console.log(`Row count: ${data.length}`);
    }
}

check();
