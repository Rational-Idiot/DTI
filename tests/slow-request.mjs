import http from 'node:http';

// The server sends 100 Continue and enters the handler before the client can
// finish the body. Hold it open to exercise changes during body(req)'s await.
export async function slowPost(t, url, headers, body) {
  const encoded = JSON.stringify(body);
  let request;
  const continued = new Promise((resolve, reject) => {
    request = http.request(url, {method: 'POST', headers: {
      ...headers, 'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(encoded), Expect: '100-continue'
    }});
    request.once('continue', resolve);
    request.once('error', reject);
  });
  const response = new Promise((resolve, reject) => {
    request.once('error', reject);
    request.once('response', res => {
      let value = '';
      res.setEncoding('utf8');
      res.on('data', chunk => {value += chunk;});
      res.once('error', reject);
      res.once('end', () => {
        try {resolve({status: res.statusCode, data: JSON.parse(value)});}
        catch (error) {reject(error);}
      });
    });
  });
  t.after(() => request.destroy());
  request.setTimeout(10000, () => request.destroy(new Error('Slow request timed out')));
  request.flushHeaders();
  await continued;
  return {finish: () => {request.end(encoded); return response;}};
}
