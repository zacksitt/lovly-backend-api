import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { Profile, ProfileSchema } from '../src/users/schemas/profile.schema';
import { User, UserSchema } from '../src/users/schemas/user.schema';

type DemoUserSeed = {
  email: string;
  name: string;
  age: number;
  gender: string;
  interestedIn: string[];
  bio: string;
  photos: string[];
};

const DEMO_PASSWORD = 'password123';
const DEMO_COUNT = 100;

const FEMALE_NAMES = [
  'Sofia',
  'Nina',
  'Maya',
  'Emma',
  'Olivia',
  'Ava',
  'Charlotte',
  'Amelia',
  'Harper',
  'Evelyn',
  'Luna',
  'Camila',
  'Aria',
  'Scarlett',
  'Victoria',
  'Madison',
  'Layla',
  'Penelope',
  'Riley',
  'Zoey',
  'Nora',
  'Lily',
  'Eleanor',
  'Hannah',
  'Lillian',
  'Addison',
  'Aubrey',
  'Ellie',
  'Stella',
  'Natalie',
  'Zoe',
  'Leah',
  'Hazel',
  'Violet',
  'Aurora',
  'Savannah',
  'Audrey',
  'Brooklyn',
  'Bella',
  'Claire',
  'Skylar',
  'Lucy',
  'Paisley',
  'Everly',
  'Anna',
  'Caroline',
  'Nova',
  'Genesis',
  'Emilia',
  'Kennedy',
];

const MALE_NAMES = [
  'Alex',
  'Jordan',
  'Liam',
  'Noah',
  'Oliver',
  'Elijah',
  'James',
  'William',
  'Benjamin',
  'Lucas',
  'Henry',
  'Theodore',
  'Jack',
  'Levi',
  'Ezra',
  'Gabriel',
  'Daniel',
  'Mateo',
  'Michael',
  'Ethan',
  'Samuel',
  'Logan',
  'Jackson',
  'Sebastian',
  'David',
  'Joseph',
  'Carter',
  'Owen',
  'Wyatt',
  'John',
  'Luke',
  'Julian',
  'Grayson',
  'Isaac',
  'Leo',
  'Jayden',
  'Mason',
  'Elias',
  'Nathan',
  'Dylan',
  'Thomas',
  'Charles',
  'Christopher',
  'Jaxon',
  'Maverick',
  'Josiah',
  'Isaiah',
  'Andrew',
  'Ezekiel',
  'Jeremiah',
];

const BIOS = [
  'Coffee, travel, and good playlists.',
  'Weekend hikes and weekday code.',
  'Foodie. Always up for a new restaurant.',
  'Dog person. Beach > mountains.',
  'Books, vinyl, and rainy Sundays.',
  'Gym in the morning, Netflix at night.',
  'Salsa classes and spicy food.',
  'Photography and golden hour.',
  'Runner training for my first half marathon.',
  'Yoga, matcha, and early mornings.',
  'Board games and craft beer.',
  'Art museums and espresso.',
  'Camping when I can, couch when I cannot.',
  'Cooking at home > dining out (usually).',
  'True crime podcasts and long walks.',
  'Music festivals and road trips.',
  'Plant parent. Ask me about my monstera.',
  'Pickleball convert. No regrets.',
  'Minimalist wardrobe, maximalist hobbies.',
  'Looking for good vibes and honest conversation.',
];

const INTEREST_PATTERNS: string[][] = [
  ['male', 'female'],
  ['male'],
  ['female'],
  ['male', 'female'],
  ['female'],
  ['male'],
];

function buildDemoUsers(): DemoUserSeed[] {
  const out: DemoUserSeed[] = [];
  for (let i = 0; i < DEMO_COUNT; i++) {
    const gender = i % 2 === 0 ? 'female' : 'male';
    const names = gender === 'female' ? FEMALE_NAMES : MALE_NAMES;
    const name = names[i % names.length];
    const age = 22 + (i % 14);
    const email = `demo${String(i).padStart(3, '0')}@app.com`;
    const interestedIn = INTEREST_PATTERNS[i % INTEREST_PATTERNS.length];
    const bio = BIOS[i % BIOS.length];
    const photoSeed = `dating-demo-${i}`;
    const photos = [`https://picsum.photos/seed/${encodeURIComponent(photoSeed)}/800/1000`];

    out.push({
      email,
      name,
      age,
      gender,
      interestedIn,
      bio,
      photos,
    });
  }
  return out;
}

const demoUsers = buildDemoUsers();

async function seed() {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/dating-app';
  await mongoose.connect(mongoUri);

  const UserModel = mongoose.model(User.name, UserSchema);
  const ProfileModel = mongoose.model(Profile.name, ProfileSchema);

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  for (const entry of demoUsers) {
    const email = entry.email.toLowerCase();

    let user = await UserModel.findOne({ email });
    if (!user) {
      user = await UserModel.create({
        email,
        passwordHash,
        emailVerified: true,
      });
    } else {
      user.passwordHash = passwordHash;
      user.emailVerified = true;
      await user.save();
    }

    const userId = user._id;

    await ProfileModel.findOneAndUpdate(
      { userId },
      {
        $set: {
          userId,
          name: entry.name,
          age: entry.age,
          gender: entry.gender,
          interestedIn: entry.interestedIn,
          bio: entry.bio,
          photos: entry.photos,
        },
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    );
  }

  const demoEmails = demoUsers.map((d) => d.email.toLowerCase());
  const userCount = await UserModel.countDocuments({
    email: { $in: demoEmails },
  });

  console.log(`Seeded ${demoUsers.length} demo users and matching profiles.`);
  console.log(`Verified: ${userCount} users match demo000–demo099 @app.com`);
  console.log(`Demo password for all seeded accounts: ${DEMO_PASSWORD}`);
  await mongoose.disconnect();
}

seed().catch(async (error) => {
  console.error('Failed to seed demo users:', error);
  await mongoose.disconnect();
  process.exit(1);
});
