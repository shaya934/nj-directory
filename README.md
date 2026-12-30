# New Jersey Business Directory

Vite + React prototype for an administrator-populated New Jersey business directory.

## Prototype features
- Public homepage, directory search, category and county browsing
- Dedicated business profile routes
- Manual business creation and editing in the admin workspace
- Outreach stages and basic AI-opportunity tracking
- Business claim-request demonstration

## Run locally
\`\`\`bash
npm install
npm run dev
npm run build
\`\`\`

## Important before public business use
This version is a front-end prototype. Business records are stored in the current browser's localStorage only. They are not shared between devices or administrators. The admin workspace is not protected by authentication. Claim requests are demonstrations and do not verify ownership. Do not use this version to store private owner data or represent a listing as verified.

Production work still required: connect Supabase for shared database persistence, secure administrator login, business-owner accounts, server-side claim verification and approval, image storage, Row Level Security, and audit history. Add and configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY only after the Supabase project is created.