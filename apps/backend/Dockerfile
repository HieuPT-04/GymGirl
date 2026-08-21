FROM maven:3.9.9-eclipse-temurin-17 AS build

WORKDIR /workspace
COPY pom.xml mvnw ./
COPY .mvn .mvn
RUN chmod +x mvnw
COPY src src
RUN ./mvnw -DskipTests package

FROM eclipse-temurin:17-jre-jammy

RUN groupadd --system gymgirl \
    && useradd --system --gid gymgirl --no-create-home gymgirl

WORKDIR /app
COPY --from=build /workspace/target/gym-girl-be-*.jar app.jar

USER gymgirl
EXPOSE 8080

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
