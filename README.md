# Trouly - Dutch Wedding Registry App

A beautiful, free Dutch wedding registry application built with Next.js, TypeScript, and Supabase.

## Features

- 🔐 **User Authentication** - Secure sign-up and sign-in with Supabase Auth
- 💑 **Couple Profiles** - Create beautiful profiles for your wedding
- 🎁 **Gift Management** - Add, edit, and organize wedding gifts by category and priority
- 👥 **Guest Access** - Share your registry link with guests to view and claim gifts
- 🇳🇱 **Dutch Interface** - Fully localized in Dutch language
- 📱 **Mobile Responsive** - Works perfectly on all devices
- 🚀 **Free Deployment** - Ready to deploy to Vercel or Netlify

## Technology Stack

- **Frontend**: Next.js 15 with App Router, React 19, TypeScript
- **Styling**: Tailwind CSS 4 with custom theme
- **Authentication**: Supabase Auth with SSR
- **Database**: Supabase (PostgreSQL)
- **Forms**: React Hook Form with Zod validation
- **Icons**: Lucide React
- **Deployment**: Vercel/Netlify ready

## Quick Start

### 1. Clone and Install

```bash
git clone <your-repo-url>
cd liefdeslijst
npm install
```

### 2. Set up Supabase

1. Create a new project at [supabase.com](https://supabase.com)
2. Copy your project URL and anon key
3. Create a `.env.local` file:

```bash
cp .env.local.example .env.local
```

Edit `.env.local` with your Supabase credentials:

```
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### 3. Set up Database

Run these SQL commands in your Supabase SQL editor:

```sql
-- Create couples table
CREATE TABLE couples (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user1_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  user2_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  partner1_name TEXT NOT NULL,
  partner2_name TEXT NOT NULL,
  wedding_date DATE,
  registry_name TEXT NOT NULL,
  description TEXT,
  photo_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create gifts table
CREATE TABLE gifts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  couple_id UUID REFERENCES couples(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  price DECIMAL(10,2),
  category TEXT NOT NULL,
  priority TEXT NOT NULL CHECK (priority IN ('low', 'medium', 'high')),
  image_url TEXT,
  store_url TEXT,
  is_claimed BOOLEAN DEFAULT FALSE,
  claimed_by_name TEXT,
  claimed_by_email TEXT,
  claimed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE couples ENABLE ROW LEVEL SECURITY;
ALTER TABLE gifts ENABLE ROW LEVEL SECURITY;

-- Policies for couples table
CREATE POLICY "Users can view all couples" ON couples FOR SELECT USING (true);
CREATE POLICY "Users can insert their own couple" ON couples FOR INSERT WITH CHECK (auth.uid() = user1_id);
CREATE POLICY "Users can update their own couple" ON couples FOR UPDATE USING (auth.uid() = user1_id OR auth.uid() = user2_id);

-- Policies for gifts table
CREATE POLICY "Everyone can view gifts" ON gifts FOR SELECT USING (true);
CREATE POLICY "Couple owners can manage gifts" ON gifts FOR ALL USING (
  EXISTS (
    SELECT 1 FROM couples
    WHERE couples.id = gifts.couple_id
    AND (couples.user1_id = auth.uid() OR couples.user2_id = auth.uid())
  )
);
CREATE POLICY "Anyone can claim gifts" ON gifts FOR UPDATE USING (
  NOT is_claimed AND (claimed_by_name IS NULL OR claimed_by_name = '')
);
```

### 4. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to see your application.

## Deployment

### Deploy to Vercel

1. Push your code to GitHub
2. Connect your repository to Vercel
3. Add your environment variables in Vercel dashboard
4. Deploy!

### Deploy to Netlify

1. Build the project: `npm run build`
2. Deploy the `out` folder to Netlify
3. Set up environment variables in Netlify dashboard

## Project Structure

```
src/
├── app/                 # Next.js App Router pages
│   ├── auth/           # Authentication pages
│   ├── create/         # Create registry page
│   ├── dashboard/      # User dashboard
│   ├── registry/       # Public registry view
│   └── page.tsx        # Homepage
├── components/         # React components
│   ├── auth/          # Authentication components
│   ├── couples/       # Couple-related components
│   ├── gifts/         # Gift management components
│   ├── layout/        # Layout components
│   └── ui/            # UI components
├── lib/               # Utilities and configurations
├── types/             # TypeScript type definitions
└── data/              # Static data (categories, etc.)
```

## Features Overview

### For Couples

- Create an account and set up your wedding profile
- Add gifts to your registry with categories, priorities, and images
- Manage your gift list with full CRUD operations
- Share your registry link with guests
- View which gifts have been claimed

### For Guests

- Browse couples' registries without creating an account
- Filter gifts by category, priority, and availability
- Claim gifts to avoid duplicates
- View couple information and wedding details

## Contributing

This is an open-source project. Feel free to contribute by:

1. Forking the repository
2. Creating a feature branch
3. Making your changes
4. Submitting a pull request

## License

MIT License - feel free to use this for your own wedding registries!

## Support

For questions or issues, please check the documentation or create an issue on GitHub.

---

Made with ❤️ for Dutch couples planning their perfect wedding day.
