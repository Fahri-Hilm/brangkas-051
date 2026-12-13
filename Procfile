release: sh -c 'if [ -n "$DATABASE_URL" ]; then npx prisma db push && npx tsx prisma/seed.ts; else echo "DATABASE_URL is not set; skipping db push and seed."; fi'
web: npm start
