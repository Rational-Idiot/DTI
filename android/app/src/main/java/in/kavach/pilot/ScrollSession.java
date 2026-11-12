package in.kavach.pilot;

/** In-memory heuristic only. No content or app history is retained. */
final class ScrollSession {
    static final long MIN_DURATION=10*60_000L, IDLE=60_000L, COOLDOWN=30*60_000L;
    static final int MIN_EVENTS=60;
    private long start=-1,last=-1,lastAlert=-COOLDOWN;
    private int events;
    void reset(){start=-1;last=-1;events=0;}
    long duration(long now){return start<0?0:now-start;}
    int count(){return events;}
    boolean observe(long now){
        if(last>=0&&now-last<1000)return false;
        if(last<0||now-last>=IDLE){start=now;events=0;}
        last=now;events++;
        return now-start>=MIN_DURATION&&events>=MIN_EVENTS&&now-lastAlert>=COOLDOWN;
    }
    void alerted(long now){lastAlert=now;reset();}
}
