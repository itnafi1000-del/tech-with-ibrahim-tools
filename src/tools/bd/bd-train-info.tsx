import { useMemo, useState } from 'react';
import { CalendarOff, Clock, MapPin, Search, Train } from 'lucide-react';

export interface BangladeshTrain {
  number: string;
  name: string;
  zone: 'East' | 'West';
  origin: string;
  destination: string;
  departure: string;
  arrival: string;
  offDay: string;
  stops: string[];
}

export const BD_INTERCITY_TRAINS: BangladeshTrain[] = [
  {
    number: '701 / 702',
    name: 'Suborno Express',
    zone: 'East',
    origin: 'Chattogram / Dhaka',
    destination: 'Dhaka / Chattogram',
    departure: '07:30 (CTG) / 16:30 (DAC)',
    arrival: '12:25 (DAC) / 21:25 (CTG)',
    offDay: 'Monday',
    stops: ['Chattogram', 'Dhaka Airport', 'Dhaka Kamalapur'],
  },
  {
    number: '787 / 788',
    name: 'Sonar Bangla Express',
    zone: 'East',
    origin: 'Dhaka / Chattogram',
    destination: 'Chattogram / Dhaka',
    departure: '07:00 (DAC) / 16:45 (CTG)',
    arrival: '11:55 (CTG) / 21:40 (DAC)',
    offDay: 'Tuesday (787) / Wednesday (788)',
    stops: ['Dhaka Kamalapur', 'Dhaka Airport', 'Chattogram'],
  },
  {
    number: '741 / 742',
    name: 'Turna Nishita Express',
    zone: 'East',
    origin: 'Chattogram / Dhaka',
    destination: 'Dhaka / Chattogram',
    departure: '23:00 (CTG) / 23:15 (DAC)',
    arrival: '05:10 (DAC) / 05:15 (CTG)',
    offDay: 'No Off-Day',
    stops: ['Chattogram', 'Feni', 'Cumilla', 'Akhaura', 'Brahmanbaria', 'Bhairab Bazar', 'Dhaka Airport', 'Dhaka Kamalapur'],
  },
  {
    number: '703 / 704',
    name: 'Mohanagar Godhuli / Provati',
    zone: 'East',
    origin: 'Chattogram / Dhaka',
    destination: 'Dhaka / Chattogram',
    departure: '15:00 (CTG) / 07:45 (DAC)',
    arrival: '21:25 (DAC) / 14:00 (CTG)',
    offDay: 'No Off-Day',
    stops: ['Chattogram', 'Feni', 'Cumilla', 'Akhaura', 'Brahmanbaria', 'Bhairab Bazar', 'Narsingdi', 'Dhaka Airport', 'Dhaka Kamalapur'],
  },
  {
    number: '721 / 722',
    name: 'Mohanagar Express',
    zone: 'East',
    origin: 'Chattogram / Dhaka',
    destination: 'Dhaka / Chattogram',
    departure: '12:30 (CTG) / 21:20 (DAC)',
    arrival: '19:10 (DAC) / 03:30 (CTG)',
    offDay: 'Sunday',
    stops: ['Chattogram', 'Feni', 'Laksam', 'Cumilla', 'Akhaura', 'Brahmanbaria', 'Ashuganj', 'Bhairab Bazar', 'Narsingdi', 'Dhaka Kamalapur'],
  },
  {
    number: '813 / 814',
    name: 'Cox\'s Bazar Express',
    zone: 'East',
    origin: 'Cox\'s Bazar / Dhaka',
    destination: 'Dhaka / Cox\'s Bazar',
    departure: '12:30 (CXB) / 22:30 (DAC)',
    arrival: '21:00 (DAC) / 07:20 (CXB)',
    offDay: 'Tuesday (813) / Monday (814)',
    stops: ['Cox\'s Bazar', 'Chattogram', 'Dhaka Airport', 'Dhaka Kamalapur'],
  },
  {
    number: '815 / 816',
    name: 'Parjatak Express',
    zone: 'East',
    origin: 'Cox\'s Bazar / Dhaka',
    destination: 'Dhaka / Cox\'s Bazar',
    departure: '20:00 (CXB) / 06:15 (DAC)',
    arrival: '04:30 (DAC) / 14:40 (CXB)',
    offDay: 'Wednesday',
    stops: ['Cox\'s Bazar', 'Chattogram', 'Dhaka Airport', 'Dhaka Kamalapur'],
  },
  {
    number: '709 / 710',
    name: 'Parabat Express',
    zone: 'East',
    origin: 'Dhaka / Sylhet',
    destination: 'Sylhet / Dhaka',
    departure: '06:30 (DAC) / 15:45 (SYL)',
    arrival: '13:00 (SYL) / 22:40 (DAC)',
    offDay: 'Tuesday',
    stops: ['Dhaka Kamalapur', 'Dhaka Airport', 'Bhairab Bazar', 'Brahmanbaria', 'Azampur', 'Shaistaganj', 'Sreemangal', 'Kulaura', 'Sylhet'],
  },
  {
    number: '739 / 740',
    name: 'Upaban Express',
    zone: 'East',
    origin: 'Dhaka / Sylhet',
    destination: 'Sylhet / Dhaka',
    departure: '20:30 (DAC) / 23:30 (SYL)',
    arrival: '04:00 (SYL) / 05:40 (DAC)',
    offDay: 'Wednesday (739) / Monday (740)',
    stops: ['Dhaka Kamalapur', 'Dhaka Airport', 'Narsingdi', 'Bhairab Bazar', 'Shaistaganj', 'Sreemangal', 'Kulaura', 'Sylhet'],
  },
  {
    number: '717 / 718',
    name: 'Joyantika Express',
    zone: 'East',
    origin: 'Dhaka / Sylhet',
    destination: 'Sylhet / Dhaka',
    departure: '11:15 (DAC) / 12:00 (SYL)',
    arrival: '19:00 (SYL) / 19:25 (DAC)',
    offDay: 'Tuesday (717) / Thursday (718)',
    stops: ['Dhaka Kamalapur', 'Dhaka Airport', 'Ashuganj', 'Brahmanbaria', 'Azampur', 'Harashpur', 'Shaistaganj', 'Sreemangal', 'Kulaura', 'Sylhet'],
  },
  {
    number: '773 / 774',
    name: 'Kalni Express',
    zone: 'East',
    origin: 'Sylhet / Dhaka',
    destination: 'Dhaka / Sylhet',
    departure: '06:15 (SYL) / 14:55 (DAC)',
    arrival: '12:55 (DAC) / 21:30 (SYL)',
    offDay: 'Friday',
    stops: ['Sylhet', 'Maijgaon', 'Kulaura', 'Sreemangal', 'Shaistaganj', 'Azampur', 'Brahmanbaria', 'Dhaka Airport', 'Dhaka Kamalapur'],
  },
  {
    number: '777 / 778',
    name: 'Haor Express',
    zone: 'East',
    origin: 'Dhaka / Mohanganj',
    destination: 'Mohanganj / Dhaka',
    departure: '22:15 (DAC) / 08:00 (MHJ)',
    arrival: '04:10 (MHJ) / 13:55 (DAC)',
    offDay: 'Friday (777) / Saturday (778)',
    stops: ['Dhaka Kamalapur', 'Dhaka Airport', 'Gafargaon', 'Mymensingh', 'Netrokona', 'Barhatta', 'Mohanganj'],
  },
  {
    number: '705 / 706',
    name: 'Ekota Express',
    zone: 'West',
    origin: 'Dhaka / Panchagarh',
    destination: 'Panchagarh / Dhaka',
    departure: '10:15 (DAC) / 21:00 (PNC)',
    arrival: '21:10 (PNC) / 07:45 (DAC)',
    offDay: 'No Off-Day',
    stops: ['Dhaka Kamalapur', 'Dhaka Airport', 'Tangail', 'Bogura', 'Santahar', 'Parbatipur', 'Dinajpur', 'Thakurgaon', 'Panchagarh'],
  },
  {
    number: '757 / 758',
    name: 'Drutojan Express',
    zone: 'West',
    origin: 'Dhaka / Panchagarh',
    destination: 'Panchagarh / Dhaka',
    departure: '20:45 (DAC) / 07:20 (PNC)',
    arrival: '07:10 (PNC) / 18:10 (DAC)',
    offDay: 'No Off-Day',
    stops: ['Dhaka Kamalapur', 'Dhaka Airport', 'Tangail', 'Jamalpur', 'Ishwardi Bypass', 'Natore', 'Santahar', 'Parbatipur', 'Dinajpur', 'Panchagarh'],
  },
  {
    number: '793 / 794',
    name: 'Panchagarh Express',
    zone: 'West',
    origin: 'Dhaka / Panchagarh',
    destination: 'Panchagarh / Dhaka',
    departure: '23:30 (DAC) / 12:10 (PNC)',
    arrival: '09:50 (PNC) / 22:10 (DAC)',
    offDay: 'No Off-Day',
    stops: ['Dhaka Kamalapur', 'Dhaka Airport', 'Parbatipur', 'Dinajpur', 'Pirganj', 'Thakurgaon', 'Panchagarh'],
  },
  {
    number: '753 / 754',
    name: 'Silkcity Express',
    zone: 'West',
    origin: 'Dhaka / Rajshahi',
    destination: 'Rajshahi / Dhaka',
    departure: '14:30 (DAC) / 07:40 (RAJ)',
    arrival: '20:20 (RAJ) / 13:15 (DAC)',
    offDay: 'Sunday',
    stops: ['Dhaka Kamalapur', 'Dhaka Airport', 'Joydebpur', 'Tangail', 'Ullapara', 'Chatmohar', 'Ishwardi Bypass', 'Abdulpur', 'Rajshahi'],
  },
  {
    number: '759 / 760',
    name: 'Padma Express',
    zone: 'West',
    origin: 'Dhaka / Rajshahi',
    destination: 'Rajshahi / Dhaka',
    departure: '22:45 (DAC) / 16:00 (RAJ)',
    arrival: '04:30 (RAJ) / 21:15 (DAC)',
    offDay: 'Tuesday',
    stops: ['Dhaka Kamalapur', 'Dhaka Airport', 'Tangail', 'Ullapara', 'Chatmohar', 'Ishwardi Bypass', 'Abdulpur', 'Rajshahi'],
  },
  {
    number: '769 / 770',
    name: 'Dhumketu Express',
    zone: 'West',
    origin: 'Dhaka / Rajshahi',
    destination: 'Rajshahi / Dhaka',
    departure: '06:00 (DAC) / 23:20 (RAJ)',
    arrival: '11:40 (RAJ) / 04:40 (DAC)',
    offDay: 'Thursday (769) / Wednesday (770)',
    stops: ['Dhaka Kamalapur', 'Dhaka Airport', 'Joydebpur', 'Tangail', 'Ullapara', 'Boral Bridge', 'Chatmohar', 'Abdulpur', 'Rajshahi'],
  },
  {
    number: '791 / 792',
    name: 'Banalata Express',
    zone: 'West',
    origin: 'Dhaka / Chapainawabganj',
    destination: 'Chapainawabganj / Dhaka',
    departure: '13:30 (DAC) / 06:00 (CNJ)',
    arrival: '19:15 (CNJ) / 11:30 (DAC)',
    offDay: 'Friday',
    stops: ['Dhaka Kamalapur', 'Dhaka Airport', 'Rajshahi', 'Chapainawabganj'],
  },
  {
    number: '725 / 726',
    name: 'Sundarban Express',
    zone: 'West',
    origin: 'Khulna / Dhaka',
    destination: 'Dhaka / Khulna',
    departure: '21:45 (KHL) / 08:00 (DAC)',
    arrival: '05:10 (DAC) / 15:40 (KHL)',
    offDay: 'Tuesday (725) / Wednesday (726)',
    stops: ['Khulna', 'Jashore', 'Chuadanga', 'Poradaha', 'Faridpur', 'Bhanga', 'Padma Bridge', 'Dhaka Kamalapur'],
  },
  {
    number: '763 / 764',
    name: 'Chitra Express',
    zone: 'West',
    origin: 'Khulna / Dhaka',
    destination: 'Dhaka / Khulna',
    departure: '09:00 (KHL) / 19:30 (DAC)',
    arrival: '17:55 (DAC) / 04:40 (KHL)',
    offDay: 'Monday',
    stops: ['Khulna', 'Jashore', 'Chuadanga', 'Alamdanga', 'Poradaha', 'Ishwardi', 'Ullapara', 'Tangail', 'Dhaka Airport', 'Dhaka Kamalapur'],
  },
  {
    number: '795 / 796',
    name: 'Benapole Express',
    zone: 'West',
    origin: 'Benapole / Dhaka',
    destination: 'Dhaka / Benapole',
    departure: '13:00 (BNL) / 23:45 (DAC)',
    arrival: '20:45 (DAC) / 07:20 (BNL)',
    offDay: 'Wednesday',
    stops: ['Benapole', 'Jhikargacha', 'Jashore', 'Mobarakganj', 'Kotchandpur', 'Poradaha', 'Bhanga', 'Padma Bridge', 'Dhaka Kamalapur'],
  },
  {
    number: '765 / 766',
    name: 'Nilsagar Express',
    zone: 'West',
    origin: 'Dhaka / Chilahati',
    destination: 'Chilahati / Dhaka',
    departure: '06:45 (DAC) / 20:00 (CHL)',
    arrival: '16:10 (CHL) / 05:30 (DAC)',
    offDay: 'Wednesday (765) / Tuesday (766)',
    stops: ['Dhaka Kamalapur', 'Dhaka Airport', 'Joydebpur', 'Tangail', 'Ishwardi Bypass', 'Natore', 'Santahar', 'Parbatipur', 'Saidpur', 'Nilphamari', 'Chilahati'],
  },
  {
    number: '771 / 772',
    name: 'Rangpur Express',
    zone: 'West',
    origin: 'Dhaka / Rangpur',
    destination: 'Rangpur / Dhaka',
    departure: '09:10 (DAC) / 20:10 (RNG)',
    arrival: '19:00 (RNG) / 06:05 (DAC)',
    offDay: 'Monday (771) / Sunday (772)',
    stops: ['Dhaka Kamalapur', 'Dhaka Airport', 'Tangail', 'Bogura', 'Santahar', 'Gaibandha', 'Pirgacha', 'Kaunia', 'Rangpur'],
  },
  {
    number: '751 / 752',
    name: 'Lalmoni Express',
    zone: 'West',
    origin: 'Dhaka / Lalmonirhat',
    destination: 'Lalmonirhat / Dhaka',
    departure: '21:45 (DAC) / 09:50 (LLM)',
    arrival: '07:35 (LLM) / 20:20 (DAC)',
    offDay: 'Friday',
    stops: ['Dhaka Kamalapur', 'Dhaka Airport', 'Joydebpur', 'Tangail', 'Bogura', 'Santahar', 'Gaibandha', 'Kaunia', 'Lalmonirhat'],
  },
  {
    number: '797 / 798',
    name: 'Kurigram Express',
    zone: 'West',
    origin: 'Dhaka / Kurigram',
    destination: 'Kurigram / Dhaka',
    departure: '20:00 (DAC) / 07:15 (KRG)',
    arrival: '05:45 (KRG) / 17:15 (DAC)',
    offDay: 'Wednesday (797) / Tuesday (798)',
    stops: ['Dhaka Kamalapur', 'Dhaka Airport', 'Natore', 'Santahar', 'Joypurhat', 'Parbatipur', 'Badarganj', 'Rangpur', 'Kaunia', 'Kurigram'],
  },
  {
    number: '723 / 724',
    name: 'Udayan Express',
    zone: 'East',
    origin: 'Chattogram / Sylhet',
    destination: 'Sylhet / Chattogram',
    departure: '21:45 (CTG) / 22:00 (SYL)',
    arrival: '05:45 (SYL) / 05:50 (CTG)',
    offDay: 'Wednesday (723) / Sunday (724)',
    stops: ['Chattogram', 'Feni', 'Laksam', 'Cumilla', 'Akhaura', 'Shaistaganj', 'Sreemangal', 'Kulaura', 'Sylhet'],
  },
  {
    number: '719 / 720',
    name: 'Paharika Express',
    zone: 'East',
    origin: 'Chattogram / Sylhet',
    destination: 'Sylhet / Chattogram',
    departure: '07:50 (CTG) / 10:30 (SYL)',
    arrival: '16:55 (SYL) / 19:35 (CTG)',
    offDay: 'Monday (719) / Wednesday (720)',
    stops: ['Chattogram', 'Feni', 'Laksam', 'Cumilla', 'Akhaura', 'Shaistaganj', 'Sreemangal', 'Kulaura', 'Sylhet'],
  },
];

const DAYS_OF_WEEK = ['All', 'No Off-Day', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function BdTrainInfoTool() {
  const [query, setQuery] = useState('');
  const [zoneFilter, setZoneFilter] = useState<'All' | 'East' | 'West'>('All');
  const [offDayFilter, setOffDayFilter] = useState('All');

  const filteredTrains = useMemo(() => {
    const q = query.trim().toLowerCase();
    return BD_INTERCITY_TRAINS.filter((train) => {
      if (zoneFilter !== 'All' && train.zone !== zoneFilter) return false;
      if (offDayFilter !== 'All') {
        if (offDayFilter === 'No Off-Day') {
          if (train.offDay !== 'No Off-Day') return false;
        } else if (!train.offDay.toLowerCase().includes(offDayFilter.toLowerCase())) {
          return false;
        }
      }
      if (!q) return true;
      return (
        train.name.toLowerCase().includes(q) ||
        train.number.toLowerCase().includes(q) ||
        train.origin.toLowerCase().includes(q) ||
        train.destination.toLowerCase().includes(q) ||
        train.stops.some((stop) => stop.toLowerCase().includes(q))
      );
    });
  }, [query, zoneFilter, offDayFilter]);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search train name, number, or station (e.g., Suborno, 701, Sylhet, Rajshahi)..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value as 'All' | 'East' | 'West')}
              aria-label="Filter by Railway Zone"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="All">All Zones (East & West)</option>
              <option value="East">East Zone (CTG / SYL)</option>
              <option value="West">West Zone (RAJ / KHL / RNG)</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={offDayFilter}
              onChange={(e) => setOffDayFilter(e.target.value)}
              aria-label="Filter by Off-Day"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {DAYS_OF_WEEK.map((day) => (
                <option key={day} value={day}>
                  {day === 'All' ? 'Any Off-Day' : `Off-Day: ${day}`}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
          Showing <span className="font-semibold text-slate-800 dark:text-slate-200">{filteredTrains.length}</span> of{' '}
          {BD_INTERCITY_TRAINS.length} built-in Bangladesh Railway intercity routes (100% offline reference).
        </p>
      </div>

      {filteredTrains.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          No trains matched your search or filter criteria. Try clearing the search box.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredTrains.map((train) => (
            <div
              key={train.number}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-950/60 dark:text-teal-400">
                      <Train className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {train.name}
                      </h3>
                      <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                        Train #{train.number} • {train.zone} Zone
                      </p>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    <CalendarOff className="h-3 w-3" />
                    <span>{train.offDay}</span>
                  </span>
                </div>

                <div className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span>
                      <span className="font-semibold">Route:</span> {train.origin} ↔ {train.destination}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span>
                      <span className="font-semibold">Dep:</span> {train.departure}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                    <span>
                      <span className="font-semibold">Arr:</span> {train.arrival}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-3 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Major Stops
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {train.stops.map((stop) => (
                    <span
                      key={stop}
                      className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      {stop}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
