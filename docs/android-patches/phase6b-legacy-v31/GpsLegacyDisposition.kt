package com.fenice.geofieldgps

import android.content.Context
import org.json.JSONObject
import java.io.File
import java.io.RandomAccessFile
import java.util.UUID

/** Explicit local disposition only. No GPS ingest, auto approval, implicit migration or remote SQL. */
internal class GpsLegacyDisposition(
 private val context:Context,
 private val inventory:GpsLegacyInventory=GpsLegacyInventory(context),
 private val journal:GpsLegacyDispositionJournal=GpsLegacyDispositionJournal(context),
 private val vault:GpsLegacyVault=GpsLegacyVault(context),
 private val verifier:LegacyActorVerifier,
 private val identityCurrent:(LegacyScope)->Boolean,
 private val now:()->Long=System::currentTimeMillis,
 private val interruption:(String)->Unit={}
) {
 private val sanitizer=GpsLegacySanitizer(context,inventory)
 private fun <T> locked(block:()->T):T {val file=File(context.noBackupFilesDir,"gps_legacy_disposition.lock");file.parentFile!!.mkdirs();return RandomAccessFile(file,"rw").use{f->val lock=f.channel.tryLock()?:error("legacy_busy");try{block()}finally{lock.release()}}}
 private fun actor(scope:LegacyScope):LegacyVerifiedActor {check(identityCurrent(scope));val a=verifier.verify()?:error("legacy_actor_unverified");check(a.scope==scope&&a.verifiedAt in (now()-300000)..now());return a}
 fun prepare(scan:LegacyScan,actions:Map<LegacyRef,LegacyAction> = emptyMap(),evidence:LegacyEvidencePort=NoLegacyEvidence):LegacyManifest=locked {
  check(identityCurrent(scan.scope));check(actions.keys.all{ref->scan.records.any{it.ref==ref}})
  GpsLegacyDispositionGate.freeze(context)
  val items=scan.records.map{m->val proof=try{evidence.read(m)}catch(_:Exception){LegacyEvidence(m.ref,m.scope,m.originalUuid,"unavailable",false,unavailable=true)};LegacyItem(m,GpsLegacyClassifier.classify(m,proof),actions[m.ref]?:LegacyAction.HOLD)}
  val manifest=LegacyManifest(UUID.randomUUID().toString(),scan.scope,items,scan.issues,now())
  val guards=JSONObject();for((k,v) in scan.guards)guards.put(k,v)
  val recipes=JSONObject()
  for((group,selected) in items.filter{it.action!=LegacyAction.HOLD}.groupBy{sanitizer.group(it)})recipes.put(group,sanitizer.recipe(selected))
  val privatePlan=JSONObject().put("metadata_digest",manifest.digest()).put("guards",guards).put("recipes",recipes)
  val bytes=privatePlan.toString().toByteArray(Charsets.UTF_8);try{vault.put(manifest.id,"guard","execution",bytes)}finally{bytes.fill(0)}
  journal.prepare(manifest)
  manifest
 }
 fun approve(consent:LegacyConsent)=locked {
  val m=journal.load(consent.manifestId)?:error("manifest_missing");val verified=actor(m.scope)
  val raw=vault.get(m.id,"guard","execution");try{check(JSONObject(String(raw,Charsets.UTF_8)).getString("metadata_digest")==m.digest())}finally{raw.fill(0)}
  journal.approve(consent,verified,now())
 }
 fun execute(id:String)=locked {
  val m=journal.load(id)?:error("manifest_missing");val verified=actor(m.scope)
  fun authorized()=identityCurrent(m.scope)&&verified.verifiedAt in (now()-300000)..now()&&GpsManualReview.held(context)&&!ForegroundLocationService.isRunning()
  if(journal.state(id)=="completed")return@locked
  check(!journal.otherActive(id))
  if(journal.state(id)=="finalizing"){
   vault.removeGuard(id,"execution");journal.transition(id,setOf("finalizing"),"completed");GpsLegacyDispositionGate.applying(context,false);return@locked
  }
  check(journal.state(id) in setOf("approved","applying","blocked"));check(m.issues.isEmpty())
  check(GpsManualReview.held(context)&&!ForegroundLocationService.isRunning())
  val raw=vault.get(id,"guard","execution");val privatePlan=try{JSONObject(String(raw,Charsets.UTF_8))}finally{raw.fill(0)}
  check(privatePlan.getString("metadata_digest")==m.digest());val guards=privatePlan.getJSONObject("guards");val recipes=privatePlan.getJSONObject("recipes")
  val selected=m.items.filter{it.action!=LegacyAction.HOLD}
  check(selected.isNotEmpty())
  // Validate every untouched source BEFORE changing any original.
  for(item in selected){val step=journal.step(id,sanitizer.group(item));
   if(step==null){check(item.metadata.sourceGeneration==inventory.generation(item.metadata.ref.store))}
   if(step==null||item.metadata.ref.store in setOf(LegacyStore.V5,LegacyStore.V2)){
    val bytes=inventory.raw(item.metadata.ref)
    if(bytes==null)check(step!=null)else try{check(legacyDigest(bytes)==guards.getString(item.metadata.guardHandle))}finally{bytes.fill(0)}
   }
  }
  GpsLegacyDispositionGate.applying(context,true)
  journal.transition(id,setOf("approved","applying","blocked"),"applying")
  try {
   for((group,items) in selected.groupBy{sanitizer.group(it)}){
    val recorded=journal.step(id,group)
    if(recorded in setOf("applied","sanitized")){
     // A durable applied step is not another deletion attempt. Revalidate its
     // outcome before skipping, including retained evidence when required.
     check(items.all{sanitizer.absent(it,recipes.getJSONObject(group))})
     for(item in items.filter{it.action==LegacyAction.RETAIN_ENCRYPTED}){
      val bytes=vault.get(id,"retained",item.metadata.ref.stable)
      try{check(legacyDigest(bytes)==guards.getString(item.metadata.guardHandle))}finally{bytes.fill(0)}
     }
     continue
    }
    check(identityCurrent(m.scope));check(GpsManualReview.held(context)&&!ForegroundLocationService.isRunning())
    // A retained original is encrypted and read-back verified before any source deletion.
    for(item in items.filter{it.action==LegacyAction.RETAIN_ENCRYPTED}){
     if(!vault.exists(id,"retained",item.metadata.ref.stable)){
      check(journal.step(id,group)==null);val bytes=inventory.raw(item.metadata.ref)?:error("source_missing")
      try{check(legacyDigest(bytes)==guards.getString(item.metadata.guardHandle));vault.put(id,"retained",item.metadata.ref.stable,bytes)}finally{bytes.fill(0)}
     }else{val bytes=vault.get(id,"retained",item.metadata.ref.stable);try{check(legacyDigest(bytes)==guards.getString(item.metadata.guardHandle))}finally{bytes.fill(0)}}
    }
    val prior=journal.step(id,group);if(prior==null)journal.mark(id,group,"intent")
    interruption("before_source")
    check(authorized());sanitizer.apply(items,recipes.getJSONObject(group),prior!=null,items.associate{it.metadata.guardHandle to guards.getString(it.metadata.guardHandle)},::authorized)
    interruption("after_source")
    journal.mark(id,group,"applied")
   }
   for(store in selected.map{it.metadata.ref.store}.filter{it in setOf(LegacyStore.V5,LegacyStore.V2)}.distinct()){
    check(identityCurrent(m.scope));sanitizer.sanitizeDatabase(store)
   }
   for((group,items) in selected.groupBy{sanitizer.group(it)}){
    check(items.all{sanitizer.absent(it,recipes.getJSONObject(group))})
    journal.mark(id,group,"sanitized")
   }
   interruption("before_complete")
   check(identityCurrent(m.scope))
   journal.transition(id,setOf("applying"),"finalizing")
   interruption("before_guard_cleanup")
   vault.removeGuard(id,"execution") // Only minimal metadata survives; retained ciphertext has a separate key.
   interruption("after_guard_cleanup")
   journal.transition(id,setOf("finalizing"),"completed")
   GpsLegacyDispositionGate.applying(context,false)
  }catch(e:Exception){if(journal.state(id)!="finalizing")journal.transition(id,setOf("applying","blocked"),"blocked");throw IllegalStateException("legacy_disposition_blocked",e)}
 }
}
