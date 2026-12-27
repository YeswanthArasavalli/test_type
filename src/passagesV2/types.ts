export type PassageTier = 'Very Short' | 'Short' | 'Medium' | 'Long';

export type CuratedPassage = {
  id: string;
  title: string;
  category: string;
  difficulty: 'Intermediate' | 'Advanced' | 'Expert';
  tier: 'Short' | 'Long';
  text: string;
};
