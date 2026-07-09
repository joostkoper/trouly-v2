# Trouly Setup Guide

## 🎉 Your Dutch Wedding Registry App is Ready!

You've successfully created a complete Dutch wedding registry web application called "Trouly". Here's everything you need to know to get it running.

## 🚀 Quick Start

### 1. Install Dependencies (Already Done)
All dependencies have been installed. Your app includes:
- Next.js 15 with App Router
- TypeScript for type safety
- Tailwind CSS 4 for styling
- Supabase for authentication and database
- React Hook Form with Zod validation
- Lucide React for icons

### 2. Set up Supabase Database

1. **Create a Supabase project:**
   - Go to [supabase.com](https://supabase.com)
   - Click "New Project"
   - Choose your organization and create a new project

2. **Configure environment variables:**
   ```bash
   cp .env.local.example .env.local
   ```

   Edit `.env.local` with your Supabase credentials:
   ```
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```

3. **Set up database tables:**
   Go to your Supabase SQL Editor and run this SQL:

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

### 3. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to see your beautiful wedding registry app!

## 📱 Features

### ✅ Completed Features:
- **User Authentication** - Sign up/sign in with email
- **Couple Profiles** - Create wedding profiles with photos and descriptions
- **Gift Management** - Add, edit, delete gifts with categories and priorities
- **Guest Access** - Public registry view for guests to browse and claim gifts
- **Mobile Responsive** - Works perfectly on all devices
- **Dutch Language** - Fully localized in Dutch
- **Search & Filters** - Guests can filter gifts by category, priority, and availability
- **Gift Claiming** - Prevent duplicate gifts with claim system

### 🎁 Gift Categories Include:
- Keuken & Eetgerei
- Wonen & Inrichting
- Slaapkamer & Badkamer
- Tuin & Buitenleven
- Technologie & Gadgets
- Sport & Fitness
- Reizen & Ervaring
- Hobby & Vrije tijd
- Kleding & Accessoires
- Diversen

## 🚀 Deployment

### Deploy to Vercel (Recommended)

1. Push your code to GitHub
2. Connect your GitHub repo to Vercel
3. Add environment variables in Vercel dashboard:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Deploy!

### Deploy to Netlify

1. Build the project: `npm run build`
2. Upload the `.next` folder to Netlify
3. Set environment variables in Netlify dashboard

## 📁 Project Structure

```
src/
├── app/                    # Next.js pages
│   ├── auth/              # Authentication
│   ├── create/            # Create registry
│   ├── dashboard/         # User dashboard
│   ├── registry/[id]/     # Public registry view
│   └── browse/            # Browse all registries
├── components/            # React components
│   ├── auth/             # Auth forms
│   ├── couples/          # Couple profiles
│   ├── gifts/            # Gift management
│   ├── layout/           # Header/Footer
│   └── ui/               # UI components
├── lib/                  # Utilities
├── types/                # TypeScript types
└── data/                 # Static data
```

## 🎯 User Journey

### For Couples:
1. Sign up and create account
2. Create couple profile with wedding details
3. Add gifts to registry with photos, prices, and priorities
4. Share registry link with guests
5. Monitor which gifts have been claimed

### For Guests:
1. Visit shared registry link
2. Browse gifts by category and priority
3. Filter available vs. claimed gifts
4. Reserve gifts to avoid duplicates

## 🔧 Configuration

### Environment Variables:
```bash
NEXT_PUBLIC_SUPABASE_URL=your_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
```

### Supabase Authentication:
- Email/password authentication enabled
- Email confirmation required for new users
- Session management with cookies

## 💡 Tips for Success

1. **Test with Real Data**: Create a test couple profile and add some gifts
2. **Share the Link**: Test the guest experience by sharing your registry URL
3. **Mobile Testing**: Check how it looks on different screen sizes
4. **SEO**: The app is already optimized with proper meta tags
5. **Security**: Row Level Security policies are configured for data protection

## 🆘 Troubleshooting

### Build Issues:
- Make sure environment variables are set
- Check that Supabase tables are created correctly

### Authentication Issues:
- Verify Supabase URL and key are correct
- Check that RLS policies are applied
- Ensure email confirmation is set up in Supabase

## 🎨 Customization

The app is fully customizable:
- Update colors in `src/app/globals.css`
- Modify components for different layouts
- Add new gift categories in `src/data/categories.ts`
- Extend types in `src/types/index.ts`

## 📦 Tech Stack Summary

- **Frontend**: Next.js 15 + React 19 + TypeScript
- **Styling**: Tailwind CSS 4
- **Database**: Supabase PostgreSQL
- **Authentication**: Supabase Auth
- **Forms**: React Hook Form + Zod
- **Icons**: Lucide React
- **Deployment**: Vercel/Netlify ready

## 🎊 You're Ready to Go!

Your Trouly app is now ready for Dutch couples to create beautiful wedding registries. The app is production-ready and can handle multiple couples and their guests.

Happy wedding planning! 💒❤️

---

*Made with ❤️ for the Dutch wedding community*