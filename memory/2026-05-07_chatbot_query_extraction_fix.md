# 2026-05-07 Chatbot AI Query Extraction Fix - Structured Filters

## Issue
The user wanted the AI to accurately filter student data based on specific database fields (like `swallowing_disorder`, `wheelchair`, `epilepsy`, `food_allergy`) instead of just relying on fuzzy string matching through a generic `keywords` array.

## Solution
1. **Structured JSON Schema**: Redesigned the AI's extraction schema to output a dedicated `filters` object with specific boolean and string fields:
   - `swallowing_disorder` (boolean)
   - `wheelchair` (boolean)
   - `epilepsy` (boolean)
   - `has_food_allergy` (boolean)
   - `has_drug_allergy` (boolean)
   - `disability_type` (string)
   - `general_keyword` (string)
2. **Updated AI Prompt**: Taught the AI to map user queries directly to these structured filters (e.g., mapping "吞嚥困難" to `swallowing_disorder: true`).
3. **Robust Backend Filtering Logic**: Rewrote the in-memory filtering logic in `server.js` to correctly apply these structured filters:
   - If a user provides a name OR a class, it filters for those specific students.
   - If a user provides filters (like `swallowing_disorder`), it strictly checks the corresponding database fields (`s.swallowing_disorder === true`, `s.food_allergy !== '無'`, etc.).
   - It correctly combines OR logic for names/classes with AND logic for the applied filters.

This ensures the AI uses the exact database schema fields to pull the correct data, rather than guessing with fuzzy text searches!