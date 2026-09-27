FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html /usr/share/nginx/html/index.html
COPY style.css /usr/share/nginx/html/style.css
COPY cv.js /usr/share/nginx/html/cv.js
COPY network.js /usr/share/nginx/html/network.js
COPY favicon.svg /usr/share/nginx/html/favicon.svg
COPY logos/ /usr/share/nginx/html/logos/
EXPOSE 80
