import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Timer, 
  Target, 
  Trophy, 
  Flame, 
  Settings, 
  Plus, 
  CheckCircle2, 
  Circle, 
  Sparkles as SparklesIcon, 
  Clock, 
  Ghost,
  BarChart3,
  MessageCircleHeart,
  ChevronRight,
  LogOut,
  User as UserIcon,
  BookOpen,
  Coffee,
  Brain,
  Cat,
  Heart,
  Palette,
  Cloud,
  Stars,
  Droplets,
  Footprints,
  Calendar,
  Zap,
  Award,
  Pause,
  Play,
  RotateCcw,
  Check,
  Star,
  Sparkles,
  Layout
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer, 
  Cell 
} from 'recharts';
import { format, isToday, isYesterday, subDays, startOfDay, parseISO, eachDayOfInterval, startOfWeek, endOfWeek, isSameDay } from 'date-fns';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { getMotivationalMessage, getStudyTips } from './lib/gemini';
import { AppState, INITIAL_USER, Task, StudySession } from './types.ts';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Persist data in local storage
const STORAGE_KEY = 'mindova_study_data';

const STARTER_GOALS = [
  { title: 'Drink 2L of water', category: 'Health', icon: 'droplets' },
  { title: 'Study for 30 minutes', category: 'Study', icon: 'book' },
  { title: 'Walk 5,000 steps', category: 'Health', icon: 'footprints' },
];

export default function App() {
  const [data, setData] = useState<AppState>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return {
          ...parsed,
          profile: { ...INITIAL_USER, ...parsed.profile },
          tasks: parsed.tasks || [],
          sessions: parsed.sessions || []
        };
      } catch (e) {
        console.error("Failed to parse saved data", e);
      }
    }
    return { profile: INITIAL_USER, tasks: [], sessions: [] };
  });

  const [activeTab, setActiveTab] = useState<'dashboard' | 'timer' | 'tasks' | 'mochi'>('dashboard');
  const [aiMessage, setAiMessage] = useState<string>("Welcome back! Let's have a wonderful study session today. 🌸");
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [timerMode, setTimerMode] = useState<'work' | 'break'>('work');
  const [mascotEmote, setMascotEmote] = useState<'happy' | 'neutral' | 'excited' | 'proud' | 'learning'>('neutral');
  const [selectedDaySummary, setSelectedDaySummary] = useState<any>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const suggestStarterGoals = () => {
    const starterTasks: Task[] = STARTER_GOALS.map(g => ({
      id: crypto.randomUUID(),
      title: g.title,
      completed: false,
      category: g.category,
      icon: g.icon
    }));
    setData(prev => ({ ...prev, tasks: [...prev.tasks, ...starterTasks] }));
  };

  const triggerCelebration = () => {
    confetti({
      particleCount: 150,
      spread: 70,
      origin: { y: 0.6 },
      colors: [data.profile.mascotColor, '#E2D1F9', '#FFF5F0', '#FF9AA2']
    });
    setMascotEmote('excited');
    setTimeout(() => setMascotEmote('happy'), 3000);
  };

  // Sync state to local storage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data]);

  // Handle Streaks on load
  useEffect(() => {
    const lastDate = data.profile.lastStudyDate;
    if (lastDate) {
      const today = startOfDay(new Date());
      const last = startOfDay(parseISO(lastDate));
      
      if (!isToday(last) && !isYesterday(last)) {
        // Reset streak if more than a day missed
        setData(prev => ({
          ...prev,
          profile: { ...prev.profile, streak: 0 }
        }));
      }
    }
  }, []);

  // Timer Logic
  useEffect(() => {
    if (isTimerRunning && timeLeft > 0) {
      setMascotEmote('learning');
      timerRef.current = setInterval(() => {
        setTimeLeft(t => t - 1);
      }, 1000);
    } else if (timeLeft === 0) {
      handleTimerComplete();
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isTimerRunning, timeLeft]);

  const handleTimerComplete = () => {
    setIsTimerRunning(false);
    if (timerMode === 'work') {
      const mins = 25;
      const points = 50;
      const exp = 20;

      triggerCelebration();

      // Update Session
      const newSession: StudySession = {
        date: new Date().toISOString(),
        durationMinutes: mins
      };

      // Check for streak update
      const todayString = new Date().toISOString();
      const needsStreakUpdate = !data.profile.lastStudyDate || !isToday(parseISO(data.profile.lastStudyDate));

      setData(prev => ({
        ...prev,
        sessions: [...prev.sessions, newSession],
        profile: {
          ...prev.profile,
          points: prev.profile.points + points,
          mochiExp: (prev.profile.mochiExp + exp) % 100,
          level: prev.profile.level + Math.floor((prev.profile.mochiExp + exp) / 100),
          totalHours: prev.profile.totalHours + (mins / 60),
          streak: needsStreakUpdate ? prev.profile.streak + 1 : prev.profile.streak,
          lastStudyDate: todayString
        }
      }));

      triggerAiMotivation("completed a session");
      setTimerMode('break');
      setTimeLeft(5 * 60);
    } else {
      setTimerMode('work');
      setTimeLeft(25 * 60);
    }
  };

  const triggerAiMotivation = async (context: string) => {
    const msg = await getMotivationalMessage(data.profile.name, data.profile.streak, data.tasks.filter(t => t.completed).length);
    setAiMessage(msg);
  };

  const addTask = (title: string, icon?: string) => {
    const newTask: Task = {
      id: crypto.randomUUID(),
      title,
      completed: false,
      category: 'General',
      icon: icon || 'target'
    };
    setData(prev => ({ ...prev, tasks: [...prev.tasks, newTask] }));
    
    // Check for "First Goal Added" badge if not already added
    if (data.tasks.length === 0 && !data.profile.badges.includes('First Goal Added')) {
       setData(prev => ({
         ...prev,
         profile: { ...prev.profile, badges: [...prev.profile.badges, 'First Goal Added'] }
       }));
    }
  };

  const toggleTask = (id: string) => {
    setData(prev => ({
      ...prev,
      tasks: prev.tasks.map(t => t.id === id ? { ...t, completed: !t.completed } : t)
    }));
    
    // Add points for completing
    const isNowCompleted = !data.tasks.find(t => t.id === id)?.completed;
    if (isNowCompleted) {
      triggerCelebration();
      setMascotEmote('proud');
      setTimeout(() => setMascotEmote('happy'), 3000);
      
      const newBadges = [...data.profile.badges];
      if (!newBadges.includes('Goal Finder')) newBadges.push('Goal Finder');
      
      setData(prev => ({
        ...prev,
        profile: { 
          ...prev.profile, 
          points: prev.profile.points + 10, 
          mochiExp: (prev.profile.mochiExp + 5) % 100,
          level: prev.profile.level + Math.floor((prev.profile.mochiExp + 5) / 100),
          badges: newBadges
        }
      }));
      triggerAiMotivation("finished a task");
    } else {
      setMascotEmote('neutral');
    }
  };

  // Stats for chart
  const getChartData = () => {
    const last7Days = [...Array(7)].map((_, i) => {
      const d = subDays(new Date(), 6 - i);
      const daySessions = data.sessions.filter(s => isToday(parseISO(s.date)) && i === 6 || ( !isToday(parseISO(s.date)) && format(parseISO(s.date), 'yyyy-MM-dd') === format(d, 'yyyy-MM-dd')));
      const totalMins = daySessions.reduce((acc, curr) => acc + curr.durationMinutes, 0);
      return {
        name: format(d, 'EEE'),
        hours: (totalMins / 60).toFixed(1),
      };
    });
    return last7Days;
  };

  // Mindova evolution stage
  const getMindovaStage = () => {
    const level = data.profile.level;
    if (level < 5) return '✨ Baby Stage';
    if (level < 15) return '🌱 Student Stage';
    return '👑 Master Stage';
  };

  const GoalIcon = ({ name, size = 20, className }: { name?: string, size?: number, className?: string }) => {
    switch (name) {
      case 'droplets': return <Droplets size={size} className={className} />;
      case 'book': return <BookOpen size={size} className={className} />;
      case 'footprints': return <Footprints size={size} className={className} />;
      case 'zap': return <Zap size={size} className={className} />;
      case 'award': return <Award size={size} className={className} />;
      default: return <Target size={size} className={className} />;
    }
  };

  const MascotIllustration = ({ type, color, emote }: { type: string, color: string, emote: string }) => {
    const getEmoteEyes = () => {
      switch (emote) {
        case 'excited': return (
          <>
            <motion.path d="M10 18a4 4 0 0 1 8 0" stroke="currentColor" fill="none" strokeWidth="2.5" strokeLinecap="round" />
            <motion.path d="M22 18a4 4 0 0 1 8 0" stroke="currentColor" fill="none" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="14" cy="18" r="1.5" fill="white" className="animate-sparkle" />
            <circle cx="26" cy="18" r="1.5" fill="white" className="animate-sparkle" />
          </>
        );
        case 'happy': return (
          <>
            <motion.path d="M10 20c2 2 4 2 6 0" stroke="currentColor" fill="none" strokeWidth="2.5" strokeLinecap="round" />
            <motion.path d="M24 20c2 2 4 2 6 0" stroke="currentColor" fill="none" strokeWidth="2.5" strokeLinecap="round" />
          </>
        );
        case 'proud': return (
          <>
             <path d="M10 18c1-1 3-1 4 0s1 3 0 4l-2 2-2-2c-1-1-1-3 0-4z" fill="#FF4D6D" />
             <path d="M26 18c1-1 3-1 4 0s1 3 0 4l-2 2-2-2c-1-1-1-3 0-4z" fill="#FF4D6D" />
          </>
        );
        case 'learning': return (
          <>
            <motion.path 
              d="M10 22 Q12 18 14 22 M22 22 Q24 18 26 22" 
              stroke="currentColor" 
              fill="none" 
              strokeWidth="2.5" 
              strokeLinecap="round" 
              animate={{ opacity: [1, 0.5, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
            />
            <rect x="12" y="26" width="16" height="4" rx="2" fill="#7986CB" opacity="0.3" />
          </>
        );
        default: return (
          <>
            <g>
              <circle cx="12" cy="19" r="4.5" fill="currentColor" />
              <circle cx="12.5" cy="17.5" r="1.2" fill="white" />
            </g>
            <g>
              <circle cx="28" cy="19" r="4.5" fill="currentColor" />
              <circle cx="28.5" cy="17.5" r="1.2" fill="white" />
            </g>
          </>
        );
      }
    };

    const getAnimals = () => {
      switch (type) {
        case 'panda':
          return (
            <g>
              {/* Ears */}
              <circle cx="8" cy="10" r="7" fill="#333" />
              <circle cx="32" cy="10" r="7" fill="#333" />
              {/* Face */}
              <circle cx="20" cy="24" r="19" fill="white" stroke="#333" strokeWidth="1.5" />
              {/* Eye Patches - Softened */}
              <ellipse cx="12" cy="20" rx="7" ry="8" fill="#333" transform="rotate(-15 12 20)" />
              <ellipse cx="28" cy="20" rx="7" ry="8" fill="#333" transform="rotate(15 28 20)" />
              {/* Nose */}
              <path d="M18 28 Q20 31 22 28" stroke="#333" fill="none" strokeWidth="2" strokeLinecap="round" />
            </g>
          );
        case 'cat':
          return (
            <g>
              {/* Ears */}
              <path d="M6 14 L12 2 L18 14" fill={color} stroke={color} strokeWidth="2" />
              <path d="M34 14 L28 2 L22 14" fill={color} stroke={color} strokeWidth="2" />
              {/* Face */}
              <circle cx="20" cy="24" r="19" fill={color} opacity="0.95" />
              {/* Whiskers */}
              <line x1="8" y1="24" x2="2" y2="22" stroke="white" strokeWidth="1" opacity="0.5" />
              <line x1="8" y1="26" x2="2" y2="28" stroke="white" strokeWidth="1" opacity="0.5" />
              <line x1="32" y1="24" x2="38" y2="22" stroke="white" strokeWidth="1" opacity="0.5" />
              <line x1="32" y1="26" x2="38" y2="28" stroke="white" strokeWidth="1" opacity="0.5" />
              <path d="M17 29 Q20 32 23 29" stroke="white" fill="none" strokeWidth="2" strokeLinecap="round" />
            </g>
          );
        case 'bunny':
        default:
          return (
            <g>
              <ellipse cx="11" cy="9" rx="5" ry="14" fill={color} transform="rotate(-10 11 9)" />
              <ellipse cx="29" cy="9" rx="5" ry="14" fill={color} transform="rotate(10 29 9)" />
              <circle cx="20" cy="24" r="19" fill={color} opacity="0.95" />
              <path d="M18 30 Q20 32 22 30" stroke="white" strokeWidth="2" strokeLinecap="round" />
            </g>
          );
      }
    }

    return (
      <motion.svg 
        viewBox="0 0 40 45" 
        className="w-full h-full text-text-main overflow-visible"
        style={{ backfaceVisibility: 'hidden' }}
        initial={{ scale: 0.9 }}
        animate={{ 
          scale: emote === 'excited' ? [1, 1.1, 1] : 1,
          y: emote === 'excited' ? [0, -10, 0] : 0,
          rotate: emote === 'excited' ? [-2, 2, -2] : 0
        }}
        transition={{ 
          duration: emote === 'excited' ? 0.3 : 4, 
          repeat: Infinity, 
          repeatType: "reverse"
        }}
      >
        {getAnimals()}
        {getEmoteEyes()}
      </motion.svg>
    );
  };

  return (
    <div className="min-h-screen pb-24 md:pb-0 md:pl-64 flex flex-col items-center overflow-hidden relative">
      {/* Decorative Background Elements */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <motion.div 
          animate={{ x: [0, 100, 0], y: [0, 50, 0] }}
          transition={{ duration: 20, repeat: Infinity }}
          className="absolute top-20 left-10 opacity-10"
        >
          <Cloud size={120} className="text-baby-pink" />
        </motion.div>
        <motion.div 
          animate={{ x: [0, -80, 0], y: [0, 40, 0] }}
          transition={{ duration: 25, repeat: Infinity }}
          className="absolute top-1/2 right-20 opacity-10"
        >
          <Cloud size={100} className="text-soft-purple" />
        </motion.div>
        <motion.div 
          animate={{ scale: [1, 1.2, 1], opacity: [0.2, 0.4, 0.2] }}
          transition={{ duration: 3, repeat: Infinity }}
          className="absolute top-1/4 left-1/3 text-baby-pink"
        >
          <SparklesIcon size={24} />
        </motion.div>
        <motion.div 
          animate={{ scale: [1, 1.3, 1], opacity: [0.1, 0.3, 0.1] }}
          transition={{ duration: 4, repeat: Infinity, delay: 1 }}
          className="absolute bottom-1/3 right-1/4 text-baby-pink"
        >
          <Stars size={32} />
        </motion.div>
      </div>

      {/* Sidebar - Desktop */}
      <nav className="fixed left-0 top-0 bottom-0 w-72 glass-card border-none rounded-none hidden md:flex flex-col p-10 z-50 overflow-hidden">
        {/* Background Accent */}
        <div className="absolute top-0 right-0 w-32 h-32 bg-baby-pink/5 blur-3xl -mr-16 -mt-16 rounded-full pointer-events-none"></div>

        <div className="flex items-center gap-4 mb-16 relative">
          <div className="w-12 h-12 rounded-[18px] bg-baby-pink flex items-center justify-center text-text-ink text-xl font-bold shadow-lg shadow-baby-pink/20">
            <span className="font-serif">M</span>
          </div>
          <span className="text-2xl font-serif font-black tracking-tight text-text-ink">Mindova</span>
        </div>

        <div className="space-y-3 flex-grow">
          <NavItem active={activeTab === 'dashboard'} icon={<Layout size={20} />} label="Overview" onClick={() => setActiveTab('dashboard')} />
          <NavItem active={activeTab === 'timer'} icon={<Timer size={20} />} label="Focus Space" onClick={() => setActiveTab('timer')} />
          <NavItem active={activeTab === 'tasks'} icon={<CheckCircle2 size={20} />} label="Curriculum" onClick={() => setActiveTab('tasks')} />
          <NavItem active={activeTab === 'mochi'} icon={<Ghost size={20} />} label="Study Buddy" onClick={() => setActiveTab('mochi')} />
        </div>

        <div className="mt-auto relative">
           <div className="p-6 rounded-3xl bg-baby-pink/10 border border-baby-pink/20 space-y-3">
              <div className="flex items-center justify-between">
                 <p className="text-[10px] font-bold uppercase tracking-widest text-baby-pink">Growth Tier</p>
                 <SparklesIcon size={12} className="text-baby-pink animate-sparkle" />
              </div>
              <p className="text-sm font-serif font-bold text-text-ink italic">{getMindovaStage()}</p>
              <div className="progress-bar !h-1.5 opacity-60">
                 <div className="progress-fill" style={{ width: `${data.profile.mochiExp}%` }}></div>
              </div>
           </div>
        </div>
      </nav>

      {/* Hero Header */}
      <header className="w-full max-w-5xl px-6 pt-12 md:pt-20 mb-12 flex flex-col md:flex-row md:items-end justify-between gap-8">
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
          <h1 className="text-5xl font-black text-text-ink mb-3 leading-none">
            Deep Work, <span className="text-baby-pink italic">{data.profile.name}!</span>
          </h1>
          <p className="text-gray-400 font-medium text-lg leading-relaxed max-w-md">
            Small steps lead to <span className="text-text-ink font-bold font-serif underline decoration-baby-pink/30 underline-offset-4 italic">remarkable mastery</span>.
          </p>
        </motion.div>
        
        <div className="flex gap-3 h-fit mb-2">
          <div className="badge-item !bg-pink-soft !text-baby-pink border-baby-pink/20">
            <Flame size={12} /> {data.profile.streak} Days 🔥
          </div>
          <div className="badge-item !bg-white">
            <Trophy size={12} className="text-warning" /> Lv. {data.profile.level}
          </div>
        </div>
      </header>

      {/* Main Content Areas */}
      <main className="w-full max-w-5xl px-6 space-y-8 flex-grow">
        
        {/* AI Motivation Message */}
        <div className="flex flex-col md:flex-row gap-8 items-start">
          <div className="flex-1 w-full space-y-8">
            {activeTab === 'dashboard' && (
              <div className="space-y-10 animate-slide-up">
                {/* Level Progress Bar - Gamification */}
                <div className="glass-card p-10 border-none shadow-soft select-none overflow-hidden relative">
                   <div className="absolute top-0 left-0 w-full h-1.5 bg-baby-pink/5"></div>
                   <div className="flex justify-between items-center mb-8">
                     <div className="flex items-center gap-5">
                        <div className="w-14 h-14 bg-baby-pink/10 rounded-[20px] flex items-center justify-center text-baby-pink">
                           <Zap size={28} />
                        </div>
                        <div>
                           <p className="text-[10px] font-black uppercase tracking-[0.25em] opacity-30 mb-1">Scholar Standing</p>
                           <h4 className="text-3xl font-serif font-black text-text-ink italic">Level {data.profile.level}</h4>
                        </div>
                     </div>
                     <div className="text-right">
                        <p className="text-sm font-black text-baby-pink tracking-widest">{data.profile.mochiExp}%</p>
                        <p className="text-[10px] font-black uppercase opacity-20 tracking-widest">Growth progression</p>
                     </div>
                   </div>
                   <div className="progress-bar !h-3">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${data.profile.mochiExp}%` }}
                        className="progress-fill"
                      />
                   </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                   {/* Daily Goals Section */}
                   <div className="glass-card p-10 flex flex-col gap-10 min-h-[480px] border-none shadow-soft">
                      <div className="flex items-center justify-between">
                         <div>
                            <p className="text-[10px] font-black uppercase tracking-[0.25em] opacity-30 mb-3">Priority Objectives</p>
                            <h3 className="text-4xl font-serif font-black text-text-ink italic">
                               {data.tasks.filter(t => t.completed).length}<span className="text-lg font-sans opacity-20 font-medium ml-2">/ {data.tasks.length} Done</span>
                            </h3>
                         </div>
                         <button 
                           onClick={() => setActiveTab('tasks')}
                           className="w-14 h-14 rounded-2xl bg-baby-pink/10 text-baby-pink flex items-center justify-center transition-all hover:bg-baby-pink hover:text-white shadow-xl shadow-baby-pink/10"
                         >
                            <Plus size={28} />
                         </button>
                      </div>

                      {data.tasks.length > 0 ? (
                        <>
                          <div className="space-y-4">
                             {data.tasks.slice(0, 4).map(task => (
                               <div key={task.id} className="group p-6 rounded-3xl bg-white border border-black/5 transition-all hover:shadow-2xl hover:shadow-pink-100/30">
                                  <div className="flex items-center justify-between">
                                     <div className="flex items-center gap-6">
                                        <div className={cn(
                                          "w-12 h-12 rounded-2xl flex items-center justify-center transition-all", 
                                          task.completed ? "bg-success/10 text-success" : "bg-baby-pink/10 text-baby-pink"
                                        )}>
                                           <GoalIcon name={task.icon} size={22} />
                                        </div>
                                        <div>
                                           <p className={cn("font-bold text-lg transition-all", task.completed ? "opacity-30 line-through italic" : "text-text-ink")}>{task.title}</p>
                                           <p className="text-[10px] font-black uppercase tracking-widest text-baby-pink/40 mt-1">{task.category || 'Focus'}</p>
                                        </div>
                                     </div>
                                     <button 
                                       onClick={() => toggleTask(task.id)}
                                       className={cn(
                                         "w-8 h-8 rounded-xl border-2 flex items-center justify-center transition-all",
                                         task.completed ? "bg-success border-success text-white" : "border-black/5 group-hover:border-baby-pink/30 shadow-inner"
                                       )}
                                     >
                                        {task.completed && <CheckCircle2 size={16} />}
                                     </button>
                                  </div>
                               </div>
                             ))}
                          </div>
                          
                          <div className="mt-auto pt-8 border-t border-black/5 flex items-center justify-center gap-2">
                             <div className="flex -space-x-2">
                                {[1,2,3].map(i => <div key={i} className="w-8 h-8 rounded-full border-2 border-white bg-pink-100 flex items-center justify-center text-[10px]">✨</div>)}
                             </div>
                             <p className="text-xs font-bold text-gray-400">
                                {data.tasks.filter(t => t.completed).length === data.tasks.length && data.tasks.length > 0
                                  ? "Full momentum reached! ✨" 
                                  : "Keep building your streak. 💪"}
                             </p>
                          </div>
                        </>
                      ) : (
                        <div className="flex flex-col items-center justify-center flex-grow space-y-8 animate-slide-up">
                           <div className="w-28 h-28 bg-pink-soft rounded-full flex items-center justify-center text-4xl relative">
                              <div className="absolute inset-0 bg-baby-pink/5 rounded-full animate-ping"></div>
                              🚀
                           </div>
                           <div className="text-center space-y-3">
                              <h4 className="text-2xl font-serif font-bold">Start your journey</h4>
                              <p className="text-sm text-gray-400 font-medium max-w-[200px] mx-auto">Build momentum by picking your first high-impact goal.</p>
                           </div>
                           <div className="flex flex-col w-full gap-2">
                              {STARTER_GOALS.slice(0, 3).map((g, i) => (
                                <button 
                                  key={i}
                                  onClick={() => addTask(g.title, g.icon)}
                                  className="w-full p-4 rounded-2xl bg-white border border-black/5 text-left flex items-center justify-between transition-all hover:bg-pink-soft hover:border-baby-pink/20 group"
                                >
                                   <div className="flex items-center gap-4">
                                      <GoalIcon name={g.icon} size={18} className="text-baby-pink group-hover:scale-110 transition-all" />
                                      <span className="text-sm font-bold text-text-ink">{g.title}</span>
                                   </div>
                                   <Plus size={14} className="text-baby-pink opacity-0 group-hover:opacity-100 transition-all" />
                                </button>
                              ))}
                           </div>
                        </div>
                      )}
                   </div>
                   
                   {/* Weekly Consistency Section */}
                   <div className="glass-card p-10 flex flex-col min-h-[480px] border-none shadow-soft">
                      <div className="flex items-center justify-between mb-12">
                         <div>
                            <p className="text-[10px] font-black uppercase tracking-[0.25em] opacity-30 mb-3">Academic Rhythm</p>
                            <h3 className="text-4xl font-serif font-black text-text-ink italic leading-none">{data.profile.streak} Day Heat 🔥</h3>
                         </div>
                         <div className="w-14 h-14 bg-orange-50 rounded-[20px] text-orange-400 flex items-center justify-center shadow-lg shadow-orange-100/50">
                            <Flame size={28} />
                         </div>
                      </div>

                      <div className="grid grid-cols-7 gap-3 mb-10">
                         {eachDayOfInterval({ 
                           start: startOfWeek(new Date(), { weekStartsOn: 1 }), 
                           end: endOfWeek(new Date(), { weekStartsOn: 1 }) 
                         }).map((day, i) => {
                            const daySessions = data.sessions.filter(s => isSameDay(parseISO(s.date), day));
                            const mins = daySessions.reduce((acc, curr) => acc + curr.durationMinutes, 0);
                            const isFuture = day > new Date();
                            const isTodayDay = isSameDay(day, new Date());
                            
                            let status: 'green' | 'yellow' | 'red' | 'gray' = 'gray';
                            if (!isFuture) {
                               if (mins >= 60) status = 'green';
                               else if (mins > 0) status = 'yellow';
                               else status = 'red';
                            }

                            return (
                              <button 
                                key={i}
                                onClick={() => setSelectedDaySummary({ date: day, mins })}
                                className="flex flex-col items-center gap-4 transition-all hover:scale-105"
                              >
                                 <span className={cn("text-[10px] font-black tracking-widest", isTodayDay ? "text-baby-pink" : "text-gray-300")}>{format(day, 'EEE')}</span>
                                 <div className={cn(
                                   "w-full aspect-square rounded-[16px] flex items-center justify-center transition-all cursor-pointer relative",
                                   status === 'green' && "bg-success text-white shadow-lg shadow-success/20",
                                   status === 'yellow' && "bg-warning text-white shadow-lg shadow-warning/20",
                                   status === 'red' && "bg-baby-pink/5 text-baby-pink/40 hover:bg-baby-pink/10",
                                   status === 'gray' && "bg-black/5 text-transparent",
                                   isTodayDay && "ring-2 ring-baby-pink ring-offset-2"
                                 )}>
                                    {status === 'green' && <Check size={16} />}
                                    {status === 'yellow' && <Clock size={16} />}
                                    {status === 'red' && <div className="w-1.5 h-1.5 rounded-full bg-baby-pink/40" />}
                                 </div>
                              </button>
                            );
                         })}
                      </div>

                      <div className="flex-grow">
                        {selectedDaySummary ? (
                          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="p-6 rounded-3xl bg-pink-soft border border-baby-pink/10">
                             <div className="flex justify-between items-center mb-3">
                               <h4 className="text-sm font-serif font-bold text-text-ink">{format(selectedDaySummary.date, 'MMMM do, yyyy')}</h4>
                               <button onClick={() => setSelectedDaySummary(null)} className="text-[10px] font-black uppercase text-baby-pink tracking-widest">Close</button>
                             </div>
                             <p className="text-xs text-text-ink/70 leading-relaxed font-medium">
                                {selectedDaySummary.mins > 0 
                                  ? `Focused study for ${selectedDaySummary.mins} minutes. This level of dedication leads to mastery. ✨` 
                                  : "A day for recovery. Remember to balance intense study with intentional rest. 💪"}
                             </p>
                          </motion.div>
                        ) : (
                          <div className="p-6 rounded-3xl bg-black/5 border border-black/5 text-center flex flex-col items-center gap-2">
                             <p className="text-sm font-serif font-bold text-text-ink">
                                {eachDayOfInterval({ 
                                  start: startOfWeek(new Date(), { weekStartsOn: 1 }), 
                                  end: endOfWeek(new Date(), { weekStartsOn: 1 }) 
                                }).filter(day => data.sessions.some(s => isSameDay(parseISO(s.date), day))).length} Active Sessions
                             </p>
                             <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Explore daily activity</p>
                          </div>
                        )}
                      </div>
                      
                      <div className="mt-8 flex gap-3 overflow-x-auto pb-4 scrollbar-hide">
                         {data.profile.badges.length > 0 ? data.profile.badges.map((badge, i) => (
                           <div key={i} className="flex-shrink-0 flex items-center gap-2 px-4 py-2 rounded-2xl bg-white border border-black/5 text-[10px] font-bold tracking-tight">
                              <Trophy size={14} className="text-warning" />
                              {badge}
                           </div>
                         )) : (
                           <p className="text-[10px] text-gray-400 font-bold italic opacity-60">Academic milestones will appear here.</p>
                         )}
                      </div>
                   </div>
                </div>
              </div>
            )}

            {activeTab === 'timer' && (
              <div className="flex flex-col items-center justify-center py-12 gap-12 animate-slide-up">
                 <div className="relative group">
                    <div className="absolute inset-0 bg-baby-pink/5 rounded-full blur-3xl animate-float"></div>
                    <div className="timer-circle relative z-10">
                       <span className="text-8xl font-serif font-black tracking-tighter text-ink tabular-nums">
                         {Math.floor(timeLeft / 60).toString().padStart(2, '0')}:{(timeLeft % 60).toString().padStart(2, '0')}
                       </span>
                       <div className="mt-8 flex flex-col items-center">
                             <p className="text-[10px] font-black uppercase tracking-[0.25em] text-baby-pink">
                                {timerMode === 'work' ? 'Deep Focus Session' : 'Mindful Reflection'}
                             </p>
                             <div className="flex gap-1.5 mt-3">
                                <div className={cn("w-2 h-2 rounded-full shadow-sm", isTimerRunning ? "bg-baby-pink animate-pulse" : "bg-gray-200")} />
                                <div className={cn("w-2 h-2 rounded-full shadow-sm", isTimerRunning ? "bg-baby-pink animate-pulse delay-75" : "bg-gray-200")} />
                                <div className={cn("w-2 h-2 rounded-full shadow-sm", isTimerRunning ? "bg-baby-pink animate-pulse delay-150" : "bg-gray-200")} />
                             </div>
                       </div>
                    </div>
                 </div>

                 <div className="flex gap-6 relative z-10 w-full max-w-sm">
                    <button 
                      onClick={() => setIsTimerRunning(!isTimerRunning)}
                      className="btn-primary flex-1 py-5 text-lg shadow-2xl flex items-center justify-center gap-3"
                    >
                      {isTimerRunning ? <Pause size={24} /> : <Play size={24} />}
                      {isTimerRunning ? 'Pause Flow' : 'Begin Focus'}
                    </button>
                    <button 
                      onClick={() => {
                        setTimeLeft(timerMode === 'work' ? 25 * 60 : 5 * 60);
                        setIsTimerRunning(false);
                      }}
                      className="btn-secondary w-20 flex items-center justify-center h-[60px]"
                    >
                      <RotateCcw size={20} />
                    </button>
                 </div>

                 <div className="flex gap-2">
                    <button onClick={() => setTimerMode('work')} className={cn("px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest border transition-all", timerMode === 'work' ? "bg-ink text-white border-ink" : "bg-white text-ink/40 border-black/5 hover:border-black/20")}>Deep Work</button>
                    <button onClick={() => setTimerMode('break')} className={cn("px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest border transition-all", timerMode === 'break' ? "bg-ink text-white border-ink" : "bg-white text-ink/40 border-black/5 hover:border-black/20")}>Short Rest</button>
                 </div>
              </div>
            )}

            {activeTab === 'tasks' && (
              <div className="space-y-12 max-w-2xl mx-auto w-full animate-slide-up pt-4">
                <div className="flex items-end justify-between px-2">
                   <div>
                      <p className="text-[10px] font-black uppercase tracking-[0.3em] opacity-30 mb-2 leading-none">Strategic Focus</p>
                      <h2 className="text-5xl font-serif font-black text-text-ink italic leading-none">Academic Planner</h2>
                   </div>
                   <div className="badge-item !bg-pink-soft !text-baby-pink !border-baby-pink/10">
                      {data.tasks.length} Commitments
                   </div>
                </div>

                <div className="glass-card p-1 items-stretch flex relative border-none shadow-soft overflow-hidden group">
                  <div className="p-6 flex items-center justify-center text-baby-pink">
                     <Target size={32} className="group-focus-within:rotate-12 transition-transform" />
                  </div>
                  <input 
                    placeholder="Capture your next priority..."
                    className="bg-transparent border-none outline-none flex-grow font-serif font-bold text-2xl text-text-ink placeholder:text-gray-200 py-8"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        const val = e.currentTarget.value.trim();
                        if (val) {
                          addTask(val);
                          e.currentTarget.value = '';
                        }
                      }
                    }}
                  />
                  <div className="p-4 flex items-center">
                     <div className="px-3 py-1.5 rounded-xl bg-text-ink text-white text-[10px] font-black tracking-widest hidden sm:block shadow-lg">ENTER</div>
                  </div>
                </div>

                <div className="space-y-6">
                  {data.tasks.length > 0 ? data.tasks.slice().reverse().map(task => (
                    <div key={task.id} className="group p-8 rounded-[32px] bg-white border border-black/5 flex items-center justify-between transition-all hover:shadow-2xl hover:shadow-pink-100/40 hover:-translate-y-1">
                       <div className="flex items-center gap-8">
                         <button 
                           onClick={() => toggleTask(task.id)}
                           className={cn(
                             "w-12 h-12 rounded-2xl border-2 flex items-center justify-center transition-all",
                             task.completed ? "bg-success border-success text-white shadow-lg shadow-success/20" : "border-black/5 group-hover:border-baby-pink/40 bg-warm-beige"
                           )}
                         >
                           {task.completed ? <Check size={24} /> : <div className="w-2.5 h-2.5 rounded-full bg-baby-pink/20" />}
                         </button>
                         <div className="space-y-2">
                           <div className="flex items-center gap-4">
                              <span className="opacity-20"><GoalIcon name={task.icon} size={16} /></span>
                              <span className={cn("text-xl font-bold transition-all", task.completed ? "line-through opacity-20 italic" : "text-text-ink")}>{task.title}</span>
                           </div>
                           <div className="flex gap-4">
                              <p className="text-[10px] font-black uppercase tracking-widest text-gray-300">{task.category || 'Focus'}</p>
                              {!task.completed && <p className="text-[10px] font-black uppercase tracking-widest text-baby-pink animate-pulse">In Progress</p>}
                           </div>
                         </div>
                       </div>
                       <button 
                         onClick={() => setData(prev => ({ ...prev, tasks: prev.tasks.filter(t => t.id !== task.id) }))}
                         className="p-4 opacity-0 group-hover:opacity-100 text-gray-100 hover:text-error hover:bg-error/5 rounded-2xl transition-all"
                       >
                          <LogOut size={20} />
                       </button>
                    </div>
                  )) : (
                    <div className="text-center py-40 space-y-8 animate-float">
                       <div className="w-40 h-40 mx-auto bg-pink-soft rounded-full flex items-center justify-center text-7xl shadow-inner relative">
                          <div className="absolute inset-0 bg-baby-pink/10 rounded-full animate-ping opacity-30"></div>
                          ☁️
                       </div>
                       <div className="space-y-3">
                          <p className="font-serif font-black text-3xl text-text-ink italic uppercase tracking-tight">Pure Ambition</p>
                          <p className="text-sm text-gray-400 font-medium tracking-wide">Capture your first goal to light up your growth path.</p>
                       </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'mochi' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 py-8 w-full max-w-5xl animate-slide-up">
                 <div className="lg:col-span-7 space-y-8">
                    <div className="glass-card p-12 border-none shadow-soft text-center group bg-white/95 relative overflow-hidden">
                       <div className="absolute top-0 left-0 w-full h-1 bg-baby-pink/10"></div>
                       <div className="w-64 h-64 mx-auto relative mb-8">
                          <div className="absolute inset-0 bg-baby-pink/20 rounded-full blur-3xl animate-pulse"></div>
                          <MascotIllustration type={data.profile.mascotType} color={data.profile.mascotColor} emote={mascotEmote} />
                       </div>
                       <div className="space-y-4">
                          <h3 className="text-4xl font-serif font-black text-text-ink italic leading-tight uppercase tracking-tight">
                            {data.profile.name}'s {data.profile.mascotType}
                          </h3>
                          <div className="flex items-center gap-3 justify-center">
                             <div className="badge-item !bg-pink-soft !text-baby-pink border-baby-pink/10 uppercase tracking-widest text-[10px]">{getMindovaStage()}</div>
                             <div className="badge-item !bg-text-ink !text-white border-text-ink uppercase tracking-widest text-[10px]">Rank {data.profile.level}</div>
                          </div>
                       </div>
                    </div>

                    <div className="glass-card p-10 border-none shadow-soft space-y-8">
                       <h4 className="text-2xl font-serif font-black border-b border-black/5 pb-4 italic">Bespoke Styling</h4>
                       <div className="space-y-8">
                          <div>
                             <p className="text-[10px] font-black uppercase tracking-widest mb-4 opacity-40">Spiritual Form</p>
                             <div className="flex flex-wrap gap-4">
                                {(['bunny', 'cat', 'bear', 'chick', 'panda'] as const).map(type => (
                                   <button 
                                      key={type}
                                      onClick={() => setData(prev => ({ ...prev, profile: { ...prev.profile, mascotType: type }}))}
                                      className={cn(
                                         "w-16 h-16 rounded-[22px] flex items-center justify-center text-3xl transition-all border-2",
                                         data.profile.mascotType === type ? "border-baby-pink bg-pink-soft shadow-xl shadow-baby-pink/5" : "border-black/5 hover:border-black/20 bg-white"
                                      )}
                                   >
                                      {type === 'bunny' ? '🐰' : type === 'cat' ? '🐱' : type === 'bear' ? '🐻' : type === 'chick' ? '🐥' : '🐼'}
                                   </button>
                                ))}
                             </div>
                          </div>

                          <div>
                             <p className="text-[10px] font-black uppercase tracking-widest mb-4 opacity-40">Affinity Color</p>
                             <div className="flex flex-wrap gap-4">
                                {['#FFD1DC', '#E2D1F9', '#FFADC3', '#B5EAD7', '#C7CEEA', '#FFF5F0'].map(color => (
                                   <button 
                                      key={color}
                                      onClick={() => setData(prev => ({ ...prev, profile: { ...prev.profile, mascotColor: color }}))}
                                      style={{ backgroundColor: color }}
                                      className={cn(
                                         "w-10 h-10 rounded-full border-4 transition-all shadow-sm",
                                         data.profile.mascotColor === color ? "border-white scale-110 shadow-lg" : "border-transparent opacity-40 hover:opacity-100"
                                      )}
                                   />
                                ))}
                             </div>
                          </div>
                       </div>
                    </div>
                 </div>
                 
                 <div className="lg:col-span-5 space-y-8">
                    <div className="glass-card p-10 border-none shadow-soft space-y-8">
                       <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-40">Academic Vitality</p>
                       <div className="space-y-8">
                          <div className="space-y-3">
                             <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-baby-pink">
                                <span>Soul Resonance</span>
                                <span>{data.profile.mochiExp}%</span>
                             </div>
                             <div className="progress-bar !h-3">
                                <motion.div 
                                  initial={{ width: 0 }}
                                  animate={{ width: `${data.profile.mochiExp}%` }}
                                  className="progress-fill" 
                                />
                             </div>
                          </div>

                          <div className="grid grid-cols-2 gap-4">
                             <div className="p-6 rounded-[28px] bg-warm-beige text-center space-y-2 border border-black/5">
                                <span className="text-2xl animate-float inline-block">🍯</span>
                                <p className="text-[10px] font-black uppercase tracking-widest opacity-40">Merit Points</p>
                                <p className="font-serif font-black text-2xl leading-none">{data.profile.points}</p>
                             </div>
                             <div className="p-6 rounded-[28px] bg-warm-beige text-center space-y-2 border border-black/5">
                                <span className="text-2xl animate-float inline-block">🔥</span>
                                <p className="text-[10px] font-black uppercase tracking-widest opacity-40">Persistence</p>
                                <p className="font-serif font-black text-2xl leading-none">{data.profile.streak} D</p>
                             </div>
                          </div>
                       </div>
                    </div>

                    <div className="glass-card p-10 border-none shadow-soft space-y-6">
                       <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-40">Unlocked Talents</p>
                       <div className="space-y-3">
                          <MochiFeatureCard 
                            icon="✨" 
                            title="Dream Guidance" 
                            desc="Mochi whispers wisdom in focus mode." 
                            active={true} 
                          />
                          <MochiFeatureCard 
                            icon="🌈" 
                            title="Aura Shift" 
                            desc="Change mood colors in settings." 
                            active={data.profile.level >= 5} 
                          />
                          <MochiFeatureCard 
                            icon="🎭" 
                            title="Soul Expressions" 
                            desc="Unique emotes for major wins." 
                            active={data.profile.level >= 10} 
                          />
                       </div>
                    </div>
                 </div>
              </div>
            )}
          </div>

          <div className="w-full md:w-80 flex flex-col gap-6">
            <div className="ai-bubble group cursor-help transition-all hover:shadow-2xl hover:shadow-baby-pink/5 hover:-translate-y-1 !border-none shadow-soft overflow-hidden relative">
               <div className="absolute top-0 right-0 p-3 opacity-10">
                  <Star size={32} className="text-baby-pink" />
               </div>
               <p className="text-sm leading-relaxed text-text-ink font-medium italic relative z-10">"{aiMessage}"</p>
               <div className="flex items-center gap-3 mt-6 relative z-10 border-t border-black/5 pt-4">
                  <div className="w-10 h-10 rounded-2xl bg-pink-soft flex items-center justify-center text-xl">
                     <MascotIllustration type={data.profile.mascotType} color={data.profile.mascotColor} emote={mascotEmote} />
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase text-gray-300 tracking-[0.2em] block leading-none mb-1">Soul Guardian</span>
                    <span className="text-xs font-bold text-baby-pink">{data.profile.name}'s Companion</span>
                  </div>
               </div>
            </div>
            
            <div className="glass-card p-8 flex flex-col gap-6 flex-1 border-none shadow-soft">
               <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-30">Academic Synopsis</p>
               <div className="space-y-5">
                  <div className="flex justify-between items-center border-b border-black/5 pb-3">
                    <span className="text-xs font-bold text-gray-400">Total Focus</span>
                    <span className="text-sm font-serif font-black text-text-ink">{data.profile.totalHours.toFixed(1)} hrs</span>
                  </div>
                  <div className="flex justify-between items-center border-b border-black/5 pb-3">
                    <span className="text-xs font-bold text-gray-400">Experience Points</span>
                    <span className="text-sm font-serif font-black text-text-ink">{data.profile.points}</span>
                  </div>
               </div>
               <div className="mt-auto pt-4">
                  <div className="badge-item w-full justify-center !bg-baby-pink !text-gray-800 border-baby-pink shadow-lg shadow-baby-pink/20">
                     <span>✨</span> Dedicated Scholar
                  </div>
               </div>
            </div>
          </div>
        </div>
      </main>

      {/* Mobile Footer Navigation */}
      <footer className="fixed bottom-6 left-6 right-6 h-20 flex items-center justify-around bg-white/80 backdrop-blur-xl border border-black/5 rounded-[28px] md:hidden z-50 shadow-soft">
        <FooterTab active={activeTab === 'dashboard'} icon={<Layout size={22} />} label="HOME" onClick={() => setActiveTab('dashboard')} />
        <FooterTab active={activeTab === 'timer'} icon={<Clock size={22} />} label="FOCUS" onClick={() => setActiveTab('timer')} />
        <FooterTab active={activeTab === 'tasks'} icon={<Target size={22} />} label="PLAN" onClick={() => setActiveTab('tasks')} />
        <FooterTab active={activeTab === 'mochi'} icon={<Cat size={22} />} label="BUDDY" onClick={() => setActiveTab('mochi')} />
      </footer>

      {/* Profile Setup / First time use */}
      {!data.profile.name || data.profile.name === INITIAL_USER.name ? (
        <div className="fixed inset-0 bg-warm-beige/95 backdrop-blur-xl z-[100] flex items-center justify-center p-6">
          <motion.div 
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="glass-card p-10 rounded-[3rem] w-full max-w-md text-center space-y-8 shadow-2xl border-white"
          >
            <div className="space-y-4">
              <div className="w-32 h-32 mx-auto relative animate-float">
                <div className="absolute inset-0 bg-baby-pink/30 rounded-full blur-2xl"></div>
                <MascotIllustration type="bunny" color="#FFD1DC" emote="happy" />
              </div>
              <div>
                <h2 className="text-4xl font-black tracking-tight">Hii there! ✨</h2>
                <p className="text-gray-500 mt-2">I'm your new study buddy. What should I call you?</p>
              </div>
            </div>
            
            <div className="space-y-4">
              <div className="space-y-1 text-left">
                <label className="text-[10px] font-black uppercase text-baby-pink ml-4 tracking-[0.2em]">Your Sweet Name</label>
                <input 
                  id="user-name-input"
                  className="w-full bg-white/50 border border-pink-100 p-5 rounded-[2rem] outline-none focus:ring-4 focus:ring-baby-pink/20 font-bold text-center text-lg placeholder:opacity-30"
                  placeholder="E.g. Hina-chan"
                />
              </div>
              
              <button 
                onClick={() => {
                  const nameEl = document.getElementById('user-name-input') as HTMLInputElement;
                  if (nameEl.value.trim()) {
                    triggerCelebration();
                    setData(prev => ({ ...prev, profile: { ...prev.profile, name: nameEl.value.trim() } }));
                    setAiMessage(`Yay! Nice to meet you, ${nameEl.value.trim()}! I'm so excited to study together! 💖`);
                  }
                }}
                className="w-full bg-baby-pink text-white py-5 rounded-[2.5rem] font-bold shadow-xl shadow-pink-200/50 hover:scale-105 active:scale-95 transition-all text-lg"
              >
                Let's Start! 👋✨
              </button>
            </div>
          </motion.div>
        </div>
      ) : null}
    </div>
  );
}

// Helper Components
function NavItem({ active, icon, label, onClick }: { active: boolean, icon: React.ReactNode, label: string, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-4 py-4 px-6 rounded-2xl transition-all duration-400 group relative",
        active ? "bg-baby-pink text-gray-800 shadow-xl shadow-baby-pink/20" : "hover:bg-pink-soft text-text-ink/60 hover:text-baby-pink"
      )}
    >
      <span className={cn("transition-all duration-400", active ? "scale-110" : "group-hover:scale-110 group-hover:rotate-6")}>{icon}</span>
      <span className="font-bold tracking-tight text-sm">{label}</span>
      {active && (
        <motion.div 
          layoutId="nav-glow"
          className="absolute inset-0 bg-white/10 rounded-2xl"
          transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
        />
      )}
    </button>
  );
}

function FooterTab({ active, icon, label, onClick }: { active: boolean, icon: React.ReactNode, label: string, onClick: () => void }) {
  return (
    <button onClick={onClick} className={cn("flex flex-col items-center gap-1 transition-all duration-300", active ? "text-baby-pink scale-110" : "text-text-ink/30 hover:text-baby-pink/50")}>
      <span className="mb-0.5">{icon}</span>
      <span className="text-[10px] font-black tracking-widest">{label}</span>
    </button>
  );
}

function MochiFeatureCard({ icon, title, desc, active }: { icon: string, title: string, desc: string, active: boolean }) {
  return (
    <div className={cn(
      "p-5 rounded-[22px] text-left transition-all flex items-start gap-4",
      active ? "bg-white/80 border border-black/5 shadow-sm opacity-100" : "bg-black/5 opacity-30 grayscale cursor-not-allowed"
    )}>
       <div className="text-2xl mt-1">{icon}</div>
       <div>
          <h5 className="text-sm font-bold text-ink leading-tight mb-1">{title}</h5>
          <p className="text-[10px] font-medium text-gray-400 leading-tight">{desc}</p>
       </div>
       {active && <div className="ml-auto w-1.5 h-1.5 rounded-full bg-success" />}
    </div>
  );
}
