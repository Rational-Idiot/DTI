import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

test('native scroll heuristic debounces, requires duration, resets on breaks and limits reminders',async()=>{
  const dir=await mkdtemp(path.join(tmpdir(),'kavach-scroll-'));
  try{
    const harness=path.join(dir,'ScrollTest.java');
    await writeFile(harness,`package in.kavach.pilot;
public class ScrollTest {
  static void check(boolean value){if(!value)throw new AssertionError();}
  public static void main(String[] args){
    ScrollSession s=new ScrollSession();
    check(!s.observe(0));check(!s.observe(200));check(s.count()==1);
    for(long t=10000;t<600000;t+=10000)check(!s.observe(t));
    check(s.observe(600000));s.alerted(600000);
    for(long t=610000;t<=1200000;t+=10000)check(!s.observe(t));
    s.reset();check(!s.observe(2400000));
    for(long t=2410000;t<3000000;t+=10000)check(!s.observe(t));
    check(s.observe(3000000));
    s=new ScrollSession();for(long t=0;t<590000;t+=10000)check(!s.observe(t));
    check(!s.observe(650000));check(s.count()==1);
    s.reset();check(s.count()==0);check(!s.observe(660000));
  }
}`);
    for(const [command,args] of [['javac',['-d',dir,'android/app/src/main/java/in/kavach/pilot/ScrollSession.java',harness]],['java',['-cp',dir,'in.kavach.pilot.ScrollTest']]]){
      const r=spawnSync(command,args,{encoding:'utf8'});assert.equal(r.status,0,r.stderr||String(r.error));
    }
  }finally{await rm(dir,{recursive:true,force:true});}
});
