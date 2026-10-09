FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY security-headers.conf /etc/nginx/security-headers.conf
COPY index.html 404.html style.css favicon.svg robots.txt sitemap.xml og.jpg /usr/share/nginx/html/
COPY cv.js scroll.js orb.js logo.js globe.js globe-data.js flow.js stack.js /usr/share/nginx/html/
COPY logos/ /usr/share/nginx/html/logos/
EXPOSE 80
