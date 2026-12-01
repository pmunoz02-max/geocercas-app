package com.fenice.geofieldgps;
import java.util.Arrays;
final class IncidentResponseBridgePolicy {
 static String endpoint(String resource) {
  if("responses".equals(resource))return "https://preview.tugeocercas.com/api/incident-form-responses";
  if("photos".equals(resource))return "https://preview.tugeocercas.com/api/incident-form-photos";
  throw new IllegalArgumentException("Invalid resource");
 }
 static boolean queryKey(String resource,String key) {
  return ("responses".equals(resource)?Arrays.asList("mode","id","incident_id","before","before_id"):"photos".equals(resource)?Arrays.asList("mode","id","incident_id","response_id"):java.util.Collections.<String>emptyList()).contains(key);
 }
 static String identityHeader(String resource) {
  endpoint(resource);
  return "responses".equals(resource)?"x-incident-form-responses-user":"x-incident-form-photos-user";
 }
}
