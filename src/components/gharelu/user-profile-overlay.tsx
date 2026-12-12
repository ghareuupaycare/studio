'use client';

import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { User, X, Eye, EyeOff, Lock, CheckCircle2, AlertCircle, LogOut } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Language, Theme } from '@/app/page';
import { useFirestore } from '@/firebase';
import { checkIdAvailability, saveUserProfile, loginUser, getStoredUser, logoutUser, UserProfile } from '@/lib/user-auth';
import { useToast } from '@/hooks/use-toast';

interface UserProfileOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  theme: Theme;
  initialMode?: 'prompt' | 'view' | 'register' | 'login';
}

export const UserProfileOverlay = ({ isOpen, onClose, lang, theme, initialMode }: UserProfileOverlayProps) => {
  const isNight = theme === 'night';
  const isHindi = lang === 'hi';
  const db = useFirestore();
  const { toast } = useToast();

  const [mode, setMode] = useState<'view' | 'register' | 'login' | 'prompt'>('view');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  
  const [formData, setFormData] = useState({
    displayName: '',
    uniqueId: '',
    password: ''
  });
  
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const storedUser = getStoredUser();
    setUser(storedUser);
    if (isOpen) {
      if (initialMode) {
        setMode(initialMode);
      } else {
        setMode(storedUser ? 'view' : 'register');
      }
    }
  }, [isOpen, initialMode]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db) return;
    setIsLoading(true);

    try {
      const isAvailable = await checkIdAvailability(db, formData.uniqueId);
      if (!isAvailable) {
        toast({ 
          variant: "destructive", 
          title: isHindi ? "ID उपलब्ध नहीं है" : "ID Not Available", 
          description: isHindi ? "कृपया कोई अन्य ID चुनें या नंबर जोड़ें।" : "Please choose another ID or add numbers." 
        });
        setIsLoading(false);
        return;
      }

      const newUser = await saveUserProfile(db, {
        uid: Math.random().toString(36).substring(7),
        uniqueId: formData.uniqueId,
        displayName: formData.displayName,
        password: formData.password
      });

      setUser(newUser || null);
      setMode('view');
      toast({ title: isHindi ? "प्रोफाइल बन गई!" : "Profile Created!", description: isHindi ? "आपकी जानकारी सुरक्षित कर दी गई है।" : "Your info has been saved safely." });
    } catch (err) {
      toast({ variant: "destructive", title: "Error" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db) return;
    setIsLoading(true);

    try {
      const loggedInUser = await loginUser(db, formData.uniqueId, formData.password);
      if (loggedInUser) {
        setUser(loggedInUser);
        setMode('view');
        toast({ title: isHindi ? "लॉगिन सफल" : "Login Successful" });
      } else {
        toast({ variant: "destructive", title: isHindi ? "गलत ID या पासवर्ड" : "Wrong ID or Password" });
      }
    } catch (err) {
      toast({ variant: "destructive", title: "Error" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    logoutUser();
    setUser(null);
    setMode('register');
    toast({ title: isHindi ? "लॉगआउट हो गया" : "Logged Out" });
  };

  const inputClass = cn(
    "h-12 rounded-xl border-2 transition-all",
    isNight ? "bg-zinc-900 border-white/10 text-white focus:border-accent" : "bg-white border-primary/10 focus:border-primary"
  );

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={cn(
        "fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90vw] max-w-md p-0 border-none rounded-[2.5rem] shadow-2xl overflow-hidden z-[200]",
        isNight ? "bg-[#0a110d] text-white" : "bg-[#FDFBF7]"
      )}>
        <DialogDescription className="sr-only">
          User profile and authentication settings. Create or login to your Gharelu Upay account.
        </DialogDescription>
        <div className={cn("p-6 pt-10 relative", isNight ? "bg-black/60" : "bg-[#14532D]")}>
          <button onClick={onClose} className="absolute top-4 right-6 text-accent hover:bg-white/10 p-2 rounded-full transition-colors"><X className="w-8 h-8 stroke-[3]" /></button>
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-accent flex items-center justify-center text-white"><User className="w-8 h-8" /></div>
            <div>
              <DialogTitle className="text-white text-xl font-headline font-black">
                {mode === 'prompt' ? (isHindi ? 'पहचान सुरक्षित करें' : 'Secure Identity') : user ? user.displayName : (isHindi ? 'मेरी प्रोफाइल' : 'My Profile')}
              </DialogTitle>
              <p className="text-white/60 text-xs font-medium">
                {user ? `@${user.uniqueId}` : (isHindi ? 'अपनी पहचान सुरक्षित करें' : 'Secure your identity')}
              </p>
            </div>
          </div>
        </div>

        <div className="p-8 space-y-6">
          {mode === 'prompt' ? (
            <div className="space-y-6 text-center">
              <div className={cn("p-6 rounded-[2rem] border-2", isNight ? "bg-white/5 border-white/5" : "bg-white border-primary/5 shadow-sm")}>
                <Lock className="w-12 h-12 text-accent mx-auto mb-4" />
                <h3 className="font-black text-lg mb-4">{isHindi ? 'अपनी पहचान और सहेजी गई चीज़ें सुरक्षित रखें (वैकल्पिक)' : 'Keep Your Identity & Saved Items Safe (Optional)'}</h3>
                <p className="text-sm opacity-80 leading-relaxed text-left">
                  {isHindi 
                    ? 'आपकी पोस्ट/गतिविधि दर्ज हो गई है। यदि आगे कभी आपका मोबाइल बदल जाए, आप नया फ़ोन लें या ब्राउज़र क्लियर/बदल जाए, तो वहीं से शुरू करने और अपनी चीज़ें सहेजे रखने के लिए आप अपनी पसंद का एक छोटा-सा यूनिक ID और पासवर्ड बना सकते हैं। यह पूरी तरह वैकल्पिक है—आप चाहें तो इसे अभी (✕) से बंद करके आगे बढ़ सकते हैं।'
                    : 'Your post/activity has been recorded. If in the future your mobile changes, you get a new phone, or your browser is cleared/changed, you can create a simple Unique ID and Password to start from where you left off and keep your items safe. This is completely optional—you can close (✕) this box anytime and continue.'}
                </p>
              </div>
              <Button onClick={() => setMode('register')} className="w-full h-14 bg-accent hover:bg-accent/90 text-white rounded-2xl font-black uppercase tracking-widest shadow-xl active:scale-95 transition-all">
                {isHindi ? 'ID-पासवर्ड बनाएँ' : 'Create ID & Password'}
              </Button>
            </div>
          ) : user ? (
            <div className="space-y-6 text-center">
              <div className={cn("p-6 rounded-[2rem] border-2", isNight ? "bg-white/5 border-white/5" : "bg-white border-primary/5 shadow-sm")}>
                <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-4" />
                <h3 className="font-black text-lg mb-2">{isHindi ? 'आप लॉगिन हैं!' : 'You are Logged in!'}</h3>
                <p className="text-sm opacity-60">
                  {isHindi ? 'आपके द्वारा सहेजे गए नुस्खे और पोस्ट अब किसी भी डिवाइस पर उपलब्ध रहेंगे।' : 'Your saved remedies and posts are now available on any device.'}
                </p>
              </div>
              <Button onClick={handleLogout} variant="ghost" className="w-full h-12 text-destructive hover:bg-destructive/10 rounded-xl font-bold">
                <LogOut className="w-4 h-4 mr-2" /> {isHindi ? 'लॉगआउट करें' : 'Logout'}
              </Button>
            </div>
          ) : mode === 'register' ? (
            <form onSubmit={handleRegister} className="space-y-5">
              <div className="space-y-2">
                <Label className="text-xs font-black uppercase opacity-40 ml-1">{isHindi ? 'आपका नाम' : 'Display Name'}</Label>
                <Input 
                  placeholder={isHindi ? "नाजो" : "Nazo"} 
                  className={inputClass} 
                  required 
                  value={formData.displayName}
                  onChange={e => setFormData(prev => ({...prev, displayName: e.target.value}))}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-black uppercase opacity-40 ml-1">{isHindi ? 'यूनिक ID' : 'Unique ID'}</Label>
                <Input 
                  placeholder="nazo123" 
                  className={inputClass} 
                  required 
                  value={formData.uniqueId}
                  onChange={e => setFormData(prev => ({...prev, uniqueId: e.target.value.replace(/\s+/g, '')}))}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-black uppercase opacity-40 ml-1">{isHindi ? 'पासवर्ड' : 'Password'}</Label>
                <div className="relative">
                  <Input 
                    type={showPassword ? 'text' : 'password'} 
                    placeholder="••••••" 
                    className={inputClass} 
                    required 
                    value={formData.password}
                    onChange={e => setFormData(prev => ({...prev, password: e.target.value}))}
                  />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 opacity-40">
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
                <p className="text-[10px] opacity-40 italic mt-1 leading-tight">
                  {isHindi ? 'ऐसा पासवर्ड चुनें जो याद रहे, इसे रिकवर करने का विकल्प नहीं है।' : 'Choose an easy-to-remember password, there is no recovery option.'}
                </p>
              </div>

              <Button type="submit" disabled={isLoading} className="w-full h-14 bg-accent hover:bg-accent/90 text-white rounded-2xl font-black uppercase tracking-widest shadow-xl">
                {isLoading ? <CheckCircle2 className="animate-pulse" /> : (isHindi ? 'प्रोफाइल बनाएं' : 'Create Profile')}
              </Button>
              
              <p className="text-center text-sm font-bold opacity-60">
                {isHindi ? 'पहले से प्रोफाइल है?' : 'Already have a profile?'} 
                <button type="button" onClick={() => setMode('login')} className="text-accent ml-2 underline">{isHindi ? 'लॉगिन करें' : 'Login'}</button>
              </p>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-5">
              <div className="space-y-2">
                <Label className="text-xs font-black uppercase opacity-40 ml-1">{isHindi ? 'यूनिक ID' : 'Unique ID'}</Label>
                <Input 
                  placeholder="nazo123" 
                  className={inputClass} 
                  required 
                  value={formData.uniqueId}
                  onChange={e => setFormData(prev => ({...prev, uniqueId: e.target.value}))}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-black uppercase opacity-40 ml-1">{isHindi ? 'पासवर्ड' : 'Password'}</Label>
                <Input 
                  type="password" 
                  placeholder="••••••" 
                  className={inputClass} 
                  required 
                  value={formData.password}
                  onChange={e => setFormData(prev => ({...prev, password: e.target.value}))}
                />
              </div>

              <Button type="submit" disabled={isLoading} className="w-full h-14 bg-[#14532D] hover:bg-[#0d3b20] text-white rounded-2xl font-black uppercase tracking-widest shadow-xl">
                {isLoading ? <CheckCircle2 className="animate-pulse" /> : (isHindi ? 'लॉगिन करें' : 'Login Now')}
              </Button>

              <p className="text-center text-sm font-bold opacity-60">
                {isHindi ? 'प्रोफाइल नहीं है?' : "Don't have a profile?"} 
                <button type="button" onClick={() => setMode('register')} className="text-accent ml-2 underline">{isHindi ? 'अभी बनाएं' : 'Create now'}</button>
              </p>
            </form>
          )}

          {mode !== 'prompt' && (
            <div className={cn("p-4 rounded-2xl flex items-start gap-3", isNight ? "bg-white/5" : "bg-primary/5")}>
              <AlertCircle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <p className="text-[11px] leading-tight font-medium opacity-60">
                {isHindi ? 'ID+Password बनाना वैकल्पिक है। यह केवल आपके सहेजे गए डेटा को नए फोन पर चालू रखने के लिए है।' : 'Creating ID+Password is optional. It is only to keep your saved data accessible on a new phone.'}
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
