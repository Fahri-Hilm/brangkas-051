release: sh -c 'if [ -n "$DATABASE_URL" ]; then npx prisma db push; else echo "DATABASE_URL is not set; skipping db push."; fi'
web: npm start
