FROM eclipse-temurin:17-jre-jammy

RUN groupadd --system gymgirl \
    && useradd --system --gid gymgirl --no-create-home gymgirl
WORKDIR /app
COPY target/gym-girl-be-*.jar app.jar
USER gymgirl
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
