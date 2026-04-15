export type InterestCategory = {
  category: string;
  options: string[];
};

export const INTEREST_CATEGORIES: InterestCategory[] = [
  {
    category: 'Lifestyle',
    options: ['Travel', 'Coffee', 'Cooking', 'Reading', 'Gaming', 'Photography'],
  },
  {
    category: 'Fitness',
    options: ['Gym', 'Running', 'Yoga', 'Hiking', 'Cycling', 'Swimming'],
  },
  {
    category: 'Music & Arts',
    options: ['Live Music', 'Concerts', 'Art', 'Dancing', 'Movies', 'Theater'],
  },
  {
    category: 'Social',
    options: ['Foodie', 'Nightlife', 'Volunteering', 'Board Games', 'Pets', 'Outdoors'],
  },
];

export const INTEREST_VALUES = INTEREST_CATEGORIES.flatMap((x) => x.options);
