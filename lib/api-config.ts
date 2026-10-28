export const apiConfig = {
  supabase: {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://okhrmgmoyxtiyoakygaa.supabase.co',
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9raHJtZ21veXh0aXlvYWt5Z2FhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTEzNzM4MjIsImV4cCI6MjEwNjk0OTgyMn0.6a2DsvI9qX0Sd0QOZxYSNjD4KIdiTYlZNWTSd6ApbW8',
  },
}
