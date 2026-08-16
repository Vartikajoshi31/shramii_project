import { create } from 'zustand';

export interface RosterShift {
  id: string;
  date: string;
  site_id: string;
  site_name: string;
  latitude: number;
  longitude: number;
  radius_meters: number;
  shift_timings: string;
  supervisor_name: string;
  guard_id: string;
  guard_name: string;
  post_assignment: string;
}

interface RosterState {
  roster: RosterShift[];
  lastUpdatedTimestamp: number | null;
  isRevalidating: boolean;
  error: string | null;

  // Actions
  loadCacheFirstRoster: () => Promise<void>;
  revalidateInBackground: (apiBaseUrl?: string) => Promise<void>;
  getStalenessLabel: (lang?: 'en' | 'hi') => string;
}

// Generate 2,000 seeded roster items locally for instant offline cache loading
function generateLocalSeededRoster(): RosterShift[] {
  const sites = [
    { name: 'DLF CyberCity Tower A, Gurgaon', lat: 28.495, lng: 77.089, radius: 200, supervisor: 'Vikram Singh (+919811223344)' },
    { name: 'Phoenix Marketcity Mall, Mumbai', lat: 19.086, lng: 72.889, radius: 150, supervisor: 'Rakesh Sharma (+919822334455)' },
    { name: 'Manyata Tech Park Gate 2, Bangalore', lat: 13.045, lng: 77.620, radius: 300, supervisor: 'Anil Deshmukh (+919833445566)' },
    { name: 'Logix Cyber Park Sector 62, Noida', lat: 28.627, lng: 77.373, radius: 250, supervisor: 'Suresh Patel (+919844556677)' },
    { name: 'RMZ Millenia Tech Park, Chennai', lat: 12.964, lng: 80.245, radius: 180, supervisor: 'Karthik Subramanian (+919855667788)' },
  ];

  const result: RosterShift[] = [];
  const today = new Date();

  let count = 0;
  for (let dayOffset = 0; dayOffset < 8; dayOffset++) {
    const shiftDate = new Date(today);
    shiftDate.setDate(today.getDate() + dayOffset);
    const dateStr = shiftDate.toISOString().split('T')[0];

    for (let i = 0; i < 250; i++) {
      count++;
      const site = sites[i % sites.length];
      const shiftType = (i % 2 === 0) ? 'Day Shift (08:00 - 20:00)' : 'Night Shift (20:00 - 08:00)';

      result.push({
        id: `rst_${dateStr}_${count}`,
        date: dateStr,
        site_id: `site_${(i % sites.length) + 1}`,
        site_name: site.name,
        latitude: site.lat + (Math.random() - 0.5) * 0.005,
        longitude: site.lng + (Math.random() - 0.5) * 0.005,
        radius_meters: site.radius,
        shift_timings: shiftType,
        supervisor_name: site.supervisor,
        guard_id: 'g_101',
        guard_name: 'Rajesh Kumar',
        post_assignment: `Main Gate Security Post #${(i % 10) + 1}`,
      });
    }
  }

  return result;
}

export const useRosterStore = create<RosterState>((set, get) => ({
  roster: [],
  lastUpdatedTimestamp: Date.now() - 2 * 3600 * 1000, // Default to 2 hours ago for staleness demonstration
  isRevalidating: false,
  error: null,

  loadCacheFirstRoster: async () => {
    // 1. Instant Cache Render (< 50ms load)
    const cachedData = generateLocalSeededRoster();
    set({
      roster: cachedData,
      isRevalidating: false,
    });
  },

  revalidateInBackground: async (apiBaseUrl = 'http://10.0.2.2:3000/api') => {
    set({ isRevalidating: true });
    try {
      const response = await fetch(`${apiBaseUrl}/roster`);
      if (response.ok) {
        const data = await response.json();
        if (data.roster && Array.isArray(data.roster)) {
          set({
            roster: data.roster,
            lastUpdatedTimestamp: Date.now(),
            isRevalidating: false,
            error: null,
          });
          return;
        }
      }
    } catch {
      // Background revalidation fail silently retains cached data
    }
    set({ isRevalidating: false });
  },

  getStalenessLabel: (lang = 'en') => {
    const timestamp = get().lastUpdatedTimestamp;
    if (!timestamp) return lang === 'hi' ? 'अपडेट स्थिति अज्ञात' : 'Update status unknown';

    const diffHours = Math.floor((Date.now() - timestamp) / (3600 * 1000));
    if (diffHours < 1) {
      return lang === 'hi' ? 'अभी-अभी अपडेट किया गया' : 'Updated just now';
    }

    return lang === 'hi'
      ? `अपडेटेड ${diffHours} घंटे पहले`
      : `Updated ${diffHours}h ago`;
  },
}));
