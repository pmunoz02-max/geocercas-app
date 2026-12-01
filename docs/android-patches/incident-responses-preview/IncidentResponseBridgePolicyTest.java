package com.fenice.geofieldgps;
import org.junit.Test;
import static org.junit.Assert.*;
public class IncidentResponseBridgePolicyTest {
 @Test public void endpointsAreFixedPreviewOnly(){assertEquals("https://preview.tugeocercas.com/api/incident-form-responses",IncidentResponseBridgePolicy.endpoint("responses"));assertEquals("https://preview.tugeocercas.com/api/incident-form-photos",IncidentResponseBridgePolicy.endpoint("photos"));for(String v:new String[]{"https://evil.test", "../incidents", "forms", "", null}){try{IncidentResponseBridgePolicy.endpoint(v);fail("accepted resource");}catch(IllegalArgumentException expected){}}}
 @Test public void queriesCannotRedirectOrReplaceIdentity(){for(String resource:new String[]{"responses","photos"})for(String key:new String[]{"url","route","org_id","user_id","authorization","resource"})assertFalse(IncidentResponseBridgePolicy.queryKey(resource,key));assertTrue(IncidentResponseBridgePolicy.queryKey("responses","before_id"));assertTrue(IncidentResponseBridgePolicy.queryKey("photos","response_id"));assertFalse(IncidentResponseBridgePolicy.queryKey("photos","before_id"));assertFalse(IncidentResponseBridgePolicy.queryKey("invalid","id"));}
 @Test public void identityHeaderMatchesResource(){assertEquals("x-incident-form-responses-user",IncidentResponseBridgePolicy.identityHeader("responses"));assertEquals("x-incident-form-photos-user",IncidentResponseBridgePolicy.identityHeader("photos"));}
}
